"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { getCurrentUser } from "@/lib/current-user";
import {
  assertLeagueWritable,
  assertSeasonStartCovered
} from "@/lib/entitlement";
import { getPool } from "@/lib/db";
import { userCanManageLeague } from "@/lib/dashboard";

export type LeagueStructureState = {
  status: "idle" | "success" | "error";
  message: string;
};

type LeagueRow = {
  id: string;
  organization_id: string;
};

type SeasonRow = {
  id: string;
  name: string;
  starts_on: string | null;
  ends_on: string | null;
  status: "open" | "closed" | "archived";
  registration_open: boolean;
};

type DivisionRow = {
  id: string;
  season_id: string;
  name: string;
  status: "active" | "archived";
};

const seasonStatuses = new Set(["open", "closed", "archived"]);
const divisionStatuses = new Set(["active", "archived"]);
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export async function createLeagueSeason(
  _previousState: LeagueStructureState,
  formData: FormData
): Promise<LeagueStructureState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const startsOn = optionalDate(formData.get("startsOn"));
    const endsOn = optionalDate(formData.get("endsOn"));
    const status = String(formData.get("status") ?? "open");

    validateSeason(leagueId, name, startsOn, endsOn, status);
    const league = await requireLeagueAccess(currentUser.id, leagueId);
    await assertSeasonStartCovered(leagueId, startsOn ? new Date(startsOn) : null);
    const seasonId = `s_${randomUUID()}`;
    const client = await getPool().connect();

    try {
      await client.query("begin");
      await client.query(
        `
        insert into seasons (
          id,
          organization_id,
          league_id,
          name,
          starts_on,
          ends_on,
          status
        )
        values ($1, $2, $3, $4, $5::date, $6::date, $7)
        `,
        [seasonId, league.organization_id, leagueId, name, startsOn, endsOn, status]
      );
      await recordStructureAudit(client, {
        leagueId,
        entityType: "season",
        entityId: seasonId,
        userId: currentUser.id,
        actionType: "created",
        previousValues: null,
        newValues: { name, startsOn, endsOn, status }
      });
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw friendlyStructureError(error, "A season with that name already exists.");
    } finally {
      client.release();
    }

    revalidatePath(`/leagues/${leagueId}/admin`);
    return { status: "success", message: "Season created." };
  } catch (error) {
    return errorState(error, "Season could not be created.");
  }
}

export async function updateLeagueSeason(
  _previousState: LeagueStructureState,
  formData: FormData
): Promise<LeagueStructureState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const seasonId = String(formData.get("seasonId") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const startsOn = optionalDate(formData.get("startsOn"));
    const endsOn = optionalDate(formData.get("endsOn"));
    const status = String(formData.get("status") ?? "");

    validateSeason(leagueId, name, startsOn, endsOn, status);

    if (!seasonId) {
      throw new Error("Choose a season to update.");
    }

    await requireLeagueAccess(currentUser.id, leagueId);
    const client = await getPool().connect();

    try {
      await client.query("begin");
      const existingResult = await client.query<SeasonRow>(
        `
        select id, name, starts_on::text, ends_on::text, status, registration_open
        from seasons
        where id = $1
          and league_id = $2
        for update
        `,
        [seasonId, leagueId]
      );
      const existing = existingResult.rows[0];

      if (!existing) {
        throw new Error("Season is not available.");
      }

      let purgedRegistrations = 0;

      if (status === "archived" && existing.status !== "archived") {
        const dependencyResult = await client.query<{
          team_count: string;
          event_count: string;
          open_registration_count: string;
        }>(
          `
          select
            (
              select count(*) from teams team
              where team.season_id = $1 and team.status <> 'archived'
            )::text as team_count,
            (
              select count(distinct game.id) filter (where game.starts_at >= now())
                + count(distinct practice.id) filter (where practice.starts_at >= now())
              from teams team
              left join games game
                on game.team_id = team.id
                or game.opponent_team_id = team.id
              left join practices practice on practice.team_id = team.id
              where team.season_id = $1
            )::text as event_count,
            (
              select count(*) from player_registrations registration
              where registration.season_id = $1
                and (
                  registration.registration_status in ('pending', 'reviewed', 'waitlisted')
                  or (
                    registration.registration_status = 'assigned'
                    and registration.assigned_player_id is null
                  )
                )
            )::text as open_registration_count
          `,
          [seasonId]
        );
        const dependencies = dependencyResult.rows[0];

        if (Number(dependencies?.team_count ?? 0) > 0) {
          throw new Error("Archive every team in this season before archiving the season.");
        }

        if (Number(dependencies?.event_count ?? 0) > 0) {
          throw new Error("Remove or reassign future season events before archiving.");
        }

        if (Number(dependencies?.open_registration_count ?? 0) > 0) {
          throw new Error(
            "Resolve or mark not placed the season's open registrations before archiving."
          );
        }

        // Archiving files the season away for good; registration rows that never
        // became players have no ongoing purpose, so purge them rather than retain
        // guardian/child PII indefinitely (promoted rows stay as intake provenance).
        const purgeResult = await client.query(
          `
          delete from player_registrations
          where season_id = $1
            and assigned_player_id is null
          `,
          [seasonId]
        );
        purgedRegistrations = purgeResult.rowCount ?? 0;
      }

      // Closing or archiving a season is the end of its intake: the registration
      // window closes with it so the Registrations page and the public embed can
      // never advertise an open window the API would reject.
      const registrationOpen =
        status === "closed" || status === "archived" ? false : existing.registration_open;

      await client.query(
        `
        update seasons
        set name = $3,
            starts_on = $4::date,
            ends_on = $5::date,
            status = $6,
            registration_open = $7
        where id = $1
          and league_id = $2
        `,
        [seasonId, leagueId, name, startsOn, endsOn, status, registrationOpen]
      );
      await recordStructureAudit(client, {
        leagueId,
        entityType: "season",
        entityId: seasonId,
        userId: currentUser.id,
        actionType: structureAction(existing.status, status),
        previousValues: {
          name: existing.name,
          startsOn: existing.starts_on,
          endsOn: existing.ends_on,
          status: existing.status,
          registrationOpen: existing.registration_open
        },
        newValues: {
          name,
          startsOn,
          endsOn,
          status,
          registrationOpen,
          ...(purgedRegistrations > 0 ? { purgedRegistrations } : {})
        }
      });
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw friendlyStructureError(error, "A season with that name already exists.");
    } finally {
      client.release();
    }

    revalidatePath(`/leagues/${leagueId}/admin`);
    revalidatePath(`/leagues/${leagueId}/admin/registrations`);
    return { status: "success", message: "Season saved." };
  } catch (error) {
    return errorState(error, "Season could not be updated.");
  }
}

// Season wind-down: mark every unresolved pool registration (pending / reviewed /
// waitlisted) in a season as not placed — a terminal outcome for families who were
// never assigned. Keeps the record for history, clears the working queue, and
// unblocks archiving. Assigned registrations are untouched.
export async function resolveSeasonRegistrations(
  _previousState: LeagueStructureState,
  formData: FormData
): Promise<LeagueStructureState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const seasonId = String(formData.get("seasonId") ?? "");

    if (!seasonId) {
      throw new Error("Choose a season.");
    }

    await requireLeagueAccess(currentUser.id, leagueId);
    const client = await getPool().connect();
    let resolvedCount = 0;

    try {
      await client.query("begin");
      const seasonResult = await client.query<{ id: string }>(
        "select id from seasons where id = $1 and league_id = $2 for update",
        [seasonId, leagueId]
      );

      if (!seasonResult.rows[0]) {
        throw new Error("Season is not available.");
      }

      const updateResult = await client.query(
        `
        update player_registrations
        set registration_status = 'not_placed',
            updated_at = now()
        where season_id = $1
          and league_id = $2
          and registration_status in ('pending', 'reviewed', 'waitlisted')
        `,
        [seasonId, leagueId]
      );
      resolvedCount = updateResult.rowCount ?? 0;
      await recordStructureAudit(client, {
        leagueId,
        entityType: "season",
        entityId: seasonId,
        userId: currentUser.id,
        actionType: "updated",
        previousValues: null,
        newValues: { registrationsMarkedNotPlaced: resolvedCount }
      });
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidatePath(`/leagues/${leagueId}/admin`);
    revalidatePath(`/leagues/${leagueId}/admin/structure`);
    revalidatePath(`/leagues/${leagueId}/admin/registrations`);
    return {
      status: "success",
      message: resolvedCount
        ? `${resolvedCount} registration${resolvedCount === 1 ? "" : "s"} marked not placed.`
        : "No open registrations to resolve."
    };
  } catch (error) {
    return errorState(error, "Registrations could not be resolved.");
  }
}

// Season wind-down: archive every remaining team in a season in one action.
// Future events stay a manual step (they can involve opponent teams), so this
// refuses while any exist — same guard the per-team archive applies.
export async function archiveSeasonTeams(
  _previousState: LeagueStructureState,
  formData: FormData
): Promise<LeagueStructureState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const seasonId = String(formData.get("seasonId") ?? "");

    if (!seasonId) {
      throw new Error("Choose a season.");
    }

    await requireLeagueAccess(currentUser.id, leagueId);
    const client = await getPool().connect();
    let archivedCount = 0;

    try {
      await client.query("begin");
      const seasonResult = await client.query<{ id: string }>(
        "select id from seasons where id = $1 and league_id = $2 for update",
        [seasonId, leagueId]
      );

      if (!seasonResult.rows[0]) {
        throw new Error("Season is not available.");
      }

      const eventResult = await client.query<{ event_count: string }>(
        `
        select (
          count(distinct game.id) filter (where game.starts_at >= now())
          + count(distinct practice.id) filter (where practice.starts_at >= now())
        )::text as event_count
        from teams team
        left join games game
          on game.team_id = team.id
          or game.opponent_team_id = team.id
        left join practices practice on practice.team_id = team.id
        where team.season_id = $1
        `,
        [seasonId]
      );

      if (Number(eventResult.rows[0]?.event_count ?? 0) > 0) {
        throw new Error(
          "Remove or reassign future season events before archiving its teams."
        );
      }

      const teamsResult = await client.query<{
        id: string;
        name: string;
        status: string;
        season_name: string | null;
      }>(
        `
        select team.id, team.name, team.status, season.name as season_name
        from teams team
        left join seasons season on season.id = team.season_id
        where team.season_id = $1 and team.status <> 'archived'
        for update of team
        `,
        [seasonId]
      );

      for (const team of teamsResult.rows) {
        await client.query("update teams set status = 'archived' where id = $1", [team.id]);
        await client.query(
          `
          insert into league_team_audit_events (
            league_id,
            team_id,
            changed_by_user_id,
            action_type,
            previous_values,
            new_values
          )
          values ($1, $2, $3, 'archived', $4::jsonb, $5::jsonb)
          `,
          [
            leagueId,
            team.id,
            currentUser.id,
            JSON.stringify({ name: team.name, season: team.season_name, status: team.status }),
            JSON.stringify({
              name: team.name,
              season: team.season_name,
              status: "archived",
              via: "season_wind_down"
            })
          ]
        );
      }
      archivedCount = teamsResult.rows.length;
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidatePath(`/leagues/${leagueId}/admin`);
    revalidatePath(`/leagues/${leagueId}/admin/structure`);
    revalidatePath(`/leagues/${leagueId}/admin/teams`);
    return {
      status: "success",
      message: archivedCount
        ? `${archivedCount} team${archivedCount === 1 ? "" : "s"} archived.`
        : "No active teams to archive."
    };
  } catch (error) {
    return errorState(error, "Season teams could not be archived.");
  }
}

// Generate an embed key not already in use. Collisions are astronomically
// unlikely (128-bit), but the retry keeps the unique constraint from surfacing a
// raw 23505 to the operator.
async function generateUniqueEmbedKey(client: PoolClient): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const key = `reg_${randomBytes(16).toString("base64url")}`;
    const existing = await client.query(
      `select 1 from seasons where registration_embed_key = $1`,
      [key]
    );
    if (existing.rows.length === 0) {
      return key;
    }
  }
  throw new Error("Could not generate a unique registration embed key.");
}

export async function setSeasonRegistrationWindow(
  _previousState: LeagueStructureState,
  formData: FormData
): Promise<LeagueStructureState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const seasonId = String(formData.get("seasonId") ?? "");
    const open = String(formData.get("open") ?? "") === "true";

    if (!seasonId) {
      throw new Error("Choose a season.");
    }

    await requireLeagueAccess(currentUser.id, leagueId);
    const client = await getPool().connect();

    try {
      await client.query("begin");
      const existingResult = await client.query<{
        status: string;
        registration_open: boolean;
        registration_embed_key: string | null;
      }>(
        `
        select status, registration_open, registration_embed_key
        from seasons
        where id = $1 and league_id = $2
        for update
        `,
        [seasonId, leagueId]
      );
      const existing = existingResult.rows[0];

      if (!existing) {
        throw new Error("Season is not available.");
      }

      if (open && (existing.status === "closed" || existing.status === "archived")) {
        throw new Error(
          "This season is closed. Reopen it under Structure before opening registration."
        );
      }

      // Opening a season that has never had a key mints one; closing keeps the
      // key so reopening reuses the same link.
      const embedKey =
        open && !existing.registration_embed_key
          ? await generateUniqueEmbedKey(client)
          : existing.registration_embed_key;

      await client.query(
        `
        update seasons
        set registration_open = $3,
            registration_embed_key = $4
        where id = $1 and league_id = $2
        `,
        [seasonId, leagueId, open, embedKey]
      );
      await recordStructureAudit(client, {
        leagueId,
        entityType: "season",
        entityId: seasonId,
        userId: currentUser.id,
        actionType: "updated",
        previousValues: {
          registrationOpen: existing.registration_open,
          registrationEmbedKeyPresent: Boolean(existing.registration_embed_key)
        },
        newValues: {
          registrationOpen: open,
          registrationEmbedKeyPresent: Boolean(embedKey)
        }
      });
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidatePath(`/leagues/${leagueId}/admin/registrations`);
    revalidatePath(`/leagues/${leagueId}/admin`);
    return {
      status: "success",
      message: open ? "Registration opened." : "Registration closed."
    };
  } catch (error) {
    return errorState(error, "Registration window could not be updated.");
  }
}

export async function rotateSeasonRegistrationKey(
  _previousState: LeagueStructureState,
  formData: FormData
): Promise<LeagueStructureState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const seasonId = String(formData.get("seasonId") ?? "");

    if (!seasonId) {
      throw new Error("Choose a season.");
    }

    await requireLeagueAccess(currentUser.id, leagueId);
    const client = await getPool().connect();

    try {
      await client.query("begin");
      const existingResult = await client.query<{ registration_embed_key: string | null }>(
        `
        select registration_embed_key
        from seasons
        where id = $1 and league_id = $2
        for update
        `,
        [seasonId, leagueId]
      );
      const existing = existingResult.rows[0];

      if (!existing) {
        throw new Error("Season is not available.");
      }

      const newKey = await generateUniqueEmbedKey(client);
      await client.query(
        `
        update seasons
        set registration_embed_key = $3
        where id = $1 and league_id = $2
        `,
        [seasonId, leagueId, newKey]
      );
      await recordStructureAudit(client, {
        leagueId,
        entityType: "season",
        entityId: seasonId,
        userId: currentUser.id,
        actionType: "updated",
        previousValues: {
          registrationEmbedKeyPresent: Boolean(existing.registration_embed_key)
        },
        newValues: { registrationEmbedKeyRotated: true }
      });
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidatePath(`/leagues/${leagueId}/admin/registrations`);
    revalidatePath(`/leagues/${leagueId}/admin`);
    return {
      status: "success",
      message: "Embed link rotated. Previous links no longer work."
    };
  } catch (error) {
    return errorState(error, "Embed link could not be rotated.");
  }
}

export async function createLeagueDivision(
  _previousState: LeagueStructureState,
  formData: FormData
): Promise<LeagueStructureState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const seasonId = String(formData.get("seasonId") ?? "");
    const name = String(formData.get("name") ?? "").trim();

    validateDivision(leagueId, seasonId, name, "active");
    const league = await requireLeagueAccess(currentUser.id, leagueId);
    const client = await getPool().connect();
    const divisionId = `d_${randomUUID()}`;

    try {
      await client.query("begin");
      const seasonResult = await client.query<{ id: string }>(
        `
        select id
        from seasons
        where id = $1
          and league_id = $2
          and status = 'open'
        `,
        [seasonId, leagueId]
      );

      if (!seasonResult.rows[0]) {
        throw new Error("Choose an open season.");
      }

      await client.query(
        `
        insert into divisions (
          id,
          organization_id,
          league_id,
          season_id,
          name,
          status
        )
        values ($1, $2, $3, $4, $5, 'active')
        `,
        [divisionId, league.organization_id, leagueId, seasonId, name]
      );
      await recordStructureAudit(client, {
        leagueId,
        entityType: "division",
        entityId: divisionId,
        userId: currentUser.id,
        actionType: "created",
        previousValues: null,
        newValues: { seasonId, name, status: "active" }
      });
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw friendlyStructureError(error, "That division already exists in this season.");
    } finally {
      client.release();
    }

    revalidatePath(`/leagues/${leagueId}/admin`);
    return { status: "success", message: "Division created." };
  } catch (error) {
    return errorState(error, "Division could not be created.");
  }
}

export async function updateLeagueDivision(
  _previousState: LeagueStructureState,
  formData: FormData
): Promise<LeagueStructureState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const divisionId = String(formData.get("divisionId") ?? "");
    const seasonId = String(formData.get("seasonId") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const status = String(formData.get("status") ?? "");

    validateDivision(leagueId, seasonId, name, status);

    if (!divisionId) {
      throw new Error("Choose a division to update.");
    }

    await requireLeagueAccess(currentUser.id, leagueId);
    const client = await getPool().connect();

    try {
      await client.query("begin");
      const existingResult = await client.query<DivisionRow>(
        `
        select id, season_id, name, status
        from divisions
        where id = $1
          and league_id = $2
        for update
        `,
        [divisionId, leagueId]
      );
      const existing = existingResult.rows[0];

      if (!existing || existing.season_id !== seasonId) {
        throw new Error("Division is not available for this season.");
      }

      if (status === "archived" && existing.status !== "archived") {
        const teamsResult = await client.query<{ team_count: string }>(
          `
          select count(*)::text as team_count
          from teams
          where division_id = $1
            and status <> 'archived'
          `,
          [divisionId]
        );

        if (Number(teamsResult.rows[0]?.team_count ?? 0) > 0) {
          throw new Error("Archive or move every active team before archiving this division.");
        }
      }

      await client.query(
        `
        update divisions
        set name = $3,
            status = $4
        where id = $1
          and league_id = $2
        `,
        [divisionId, leagueId, name, status]
      );
      await client.query(
        `
        update teams
        set age_group = $2
        where division_id = $1
        `,
        [divisionId, name]
      );
      await recordStructureAudit(client, {
        leagueId,
        entityType: "division",
        entityId: divisionId,
        userId: currentUser.id,
        actionType: structureAction(existing.status, status),
        previousValues: {
          seasonId: existing.season_id,
          name: existing.name,
          status: existing.status
        },
        newValues: { seasonId, name, status }
      });
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw friendlyStructureError(error, "That division name is already in use.");
    } finally {
      client.release();
    }

    revalidatePath(`/leagues/${leagueId}/admin`);
    return { status: "success", message: "Division saved." };
  } catch (error) {
    return errorState(error, "Division could not be updated.");
  }
}

async function requireLeagueAccess(userId: string, leagueId: string) {
  if (!leagueId || !(await userCanManageLeague(userId, leagueId))) {
    throw new Error("You do not have permission to manage this league structure.");
  }
  // Locked leagues are read-only until renewed (entitlement plan §5).
  await assertLeagueWritable(leagueId);

  const result = await getPool().query<LeagueRow>(
    "select id, organization_id from leagues where id = $1",
    [leagueId]
  );
  const league = result.rows[0];

  if (!league) {
    throw new Error("League is not available.");
  }

  return league;
}

function validateSeason(
  leagueId: string,
  name: string,
  startsOn: string | null,
  endsOn: string | null,
  status: string
) {
  if (!leagueId || !name) {
    throw new Error("League and season name are required.");
  }

  if (name.length > 60) {
    throw new Error("Season name must be 60 characters or fewer.");
  }

  if (!seasonStatuses.has(status)) {
    throw new Error("Choose a valid season status.");
  }

  if (startsOn && endsOn && startsOn > endsOn) {
    throw new Error("Season end date must be on or after its start date.");
  }
}

function validateDivision(
  leagueId: string,
  seasonId: string,
  name: string,
  status: string
) {
  if (!leagueId || !seasonId || !name) {
    throw new Error("League, season, and division name are required.");
  }

  if (name.length > 50) {
    throw new Error("Division name must be 50 characters or fewer.");
  }

  if (!divisionStatuses.has(status)) {
    throw new Error("Choose a valid division status.");
  }
}

function optionalDate(value: FormDataEntryValue | null) {
  const date = String(value ?? "").trim();

  if (!date) {
    return null;
  }

  if (!datePattern.test(date)) {
    throw new Error("Choose a valid calendar date.");
  }

  return date;
}

function structureAction(previousStatus: string, nextStatus: string) {
  if (previousStatus === nextStatus) {
    return "updated";
  }

  // Leaving 'archived' is a restore no matter where it lands (the archive
  // section re-files seasons as 'closed'; an operator may then reopen).
  if (previousStatus === "archived") {
    return "restored";
  }

  if (nextStatus === "open") {
    return "reopened";
  }

  if (nextStatus === "closed") {
    return "closed";
  }

  if (nextStatus === "archived") {
    return "archived";
  }

  return "updated";
}

async function recordStructureAudit(
  client: PoolClient,
  event: {
    leagueId: string;
    entityType: "season" | "division";
    entityId: string;
    userId: string;
    actionType: string;
    previousValues: Record<string, unknown> | null;
    newValues: Record<string, unknown>;
  }
) {
  await client.query(
    `
    insert into league_structure_audit_events (
      league_id,
      entity_type,
      entity_id,
      changed_by_user_id,
      action_type,
      previous_values,
      new_values
    )
    values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)
    `,
    [
      event.leagueId,
      event.entityType,
      event.entityId,
      event.userId,
      event.actionType,
      event.previousValues ? JSON.stringify(event.previousValues) : null,
      JSON.stringify(event.newValues)
    ]
  );
}

function friendlyStructureError(error: unknown, duplicateMessage: string) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  ) {
    return new Error(duplicateMessage);
  }

  return error;
}

function errorState(error: unknown, fallback: string): LeagueStructureState {
  return {
    status: "error",
    message: error instanceof Error ? error.message : fallback
  };
}
