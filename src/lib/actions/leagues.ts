"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PoolClient } from "pg";
import { getCurrentUser } from "@/lib/current-user";
import { getPool } from "@/lib/db";
import { userCanManageLeague } from "@/lib/dashboard";

type LeagueRow = {
  id: string;
  organization_id: string;
};

type TeamRegistrationRow = {
  id: string;
  name: string;
  age_group: string | null;
  season_id: string | null;
  season_name: string | null;
  division_id: string | null;
  status: string;
  notes: string | null;
};

type RegistrationStructureRow = {
  season_id: string;
  season_name: string;
  division_id: string;
  division_name: string;
};

const statusOptions = new Set(["active", "archived"]);

export type LeagueTeamRegistrationState = {
  status: "idle" | "success" | "error";
  message: string;
};

export async function registerLeagueTeam(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const leagueId = String(formData.get("leagueId") ?? "");
  const teamName = String(formData.get("teamName") ?? "").trim();
  const seasonId = String(formData.get("seasonId") ?? "");
  const divisionId = String(formData.get("divisionId") ?? "");
  const status = String(formData.get("status") ?? "active");
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!leagueId || !teamName || !seasonId || !divisionId) {
    throw new Error("League, team name, division, and season are required.");
  }

  if (teamName.length > 90) {
    throw new Error("Team name must be 90 characters or fewer.");
  }

  if (!statusOptions.has(status)) {
    throw new Error("Choose a valid team status.");
  }

  if ((notes?.length ?? 0) > 500) {
    throw new Error("Team notes must be 500 characters or fewer.");
  }

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("You do not have permission to register teams for this league.");
  }

  const pool = getPool();
  const client = await pool.connect();
  let teamId = "";

  try {
    await client.query("begin");

    const leagueResult = await client.query<LeagueRow>(
      "select id, organization_id from leagues where id = $1",
      [leagueId]
    );
    const league = leagueResult.rows[0];

    if (!league) {
      throw new Error("League is not available.");
    }

    const structure = await getRegistrationStructure(client, leagueId, seasonId, divisionId);
    teamId = `t_${randomUUID()}`;

    const duplicateResult = await client.query<{ id: string }>(
      `
      select id
      from teams
      where league_id = $1
        and lower(name) = lower($2)
        and division_id = $3
        and season_id = $4
      limit 1
      `,
      [leagueId, teamName, divisionId, seasonId]
    );

    if (duplicateResult.rows[0]) {
      throw new Error("That team is already registered in this league season and division.");
    }

    await client.query(
      `
      insert into teams (
        id,
        organization_id,
        league_id,
        season_id,
        division_id,
        name,
        age_group,
        status,
        games_played,
        ai_enabled,
        notes
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8, 0, true, $9)
      `,
      [
        teamId,
        league.organization_id,
        leagueId,
        seasonId,
        divisionId,
        teamName,
        structure.division_name,
        status,
        notes
      ]
    );

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidatePath(`/leagues/${leagueId}/admin`);
  redirect(`/teams/${teamId}/admin`);
}

export async function updateLeagueTeamRegistration(
  _previousState: LeagueTeamRegistrationState,
  formData: FormData
): Promise<LeagueTeamRegistrationState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const { leagueId, teamId } = await updateLeagueTeamRegistrationRecord(
      currentUser.id,
      formData
    );

    revalidatePath(`/leagues/${leagueId}/admin`);
    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/teams/${teamId}/admin`);
    revalidatePath(`/teams/${teamId}/roster`);
    revalidatePath(`/teams/${teamId}/schedule`);

    return {
      status: "success",
      message: "Registration saved."
    };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Registration could not be updated."
    };
  }
}

async function updateLeagueTeamRegistrationRecord(
  currentUserId: string,
  formData: FormData
) {
  const leagueId = String(formData.get("leagueId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const teamName = String(formData.get("teamName") ?? "").trim();
  const seasonId = String(formData.get("seasonId") ?? "");
  const divisionId = String(formData.get("divisionId") ?? "");
  const status = String(formData.get("status") ?? "");
  const notes = String(formData.get("notes") ?? "").trim() || null;

  validateTeamRegistration(leagueId, teamName, seasonId, divisionId, status);

  if ((notes?.length ?? 0) > 500) {
    throw new Error("Team notes must be 500 characters or fewer.");
  }

  if (!teamId) {
    throw new Error("Choose a registered team to update.");
  }

  if (!(await userCanManageLeague(currentUserId, leagueId))) {
    throw new Error("You do not have permission to update this league registration.");
  }

  const client = await getPool().connect();

  try {
    await client.query("begin");

    const leagueResult = await client.query<LeagueRow>(
      "select id, organization_id from leagues where id = $1",
      [leagueId]
    );
    const league = leagueResult.rows[0];

    if (!league) {
      throw new Error("League is not available.");
    }

    const existingResult = await client.query<TeamRegistrationRow>(
      `
      select
        team.id,
        team.name,
        team.age_group,
        team.season_id,
        season.name as season_name,
        team.division_id,
        team.status,
        team.notes
      from teams team
      left join seasons season on season.id = team.season_id
      where team.id = $1
        and team.league_id = $2
      for update of team
      `,
      [teamId, leagueId]
    );
    const existing = existingResult.rows[0];

    if (!existing) {
      throw new Error("Registered team is not available.");
    }

    if (status === "archived" && existing.status !== "archived") {
      const futureEventsResult = await client.query<{ event_count: string }>(
        `
        select (
          (
            select count(*)
            from games
            where (team_id = $1 or opponent_team_id = $1)
              and starts_at >= now()
          )
          +
          (select count(*) from practices where team_id = $1 and starts_at >= now())
        )::text as event_count
        `,
        [teamId]
      );

      if (Number(futureEventsResult.rows[0]?.event_count ?? 0) > 0) {
        throw new Error(
          "Remove or reassign future games and practices before archiving this team."
        );
      }
    }

    const structureChanged =
      existing.season_id !== seasonId || existing.division_id !== divisionId;
    const structure = await getRegistrationStructure(
      client,
      leagueId,
      seasonId,
      divisionId,
      !structureChanged
    );
    const duplicateResult = await client.query<{ id: string }>(
      `
      select id
      from teams
      where league_id = $1
        and id <> $2
        and lower(name) = lower($3)
        and division_id = $4
        and season_id = $5
      limit 1
      `,
      [leagueId, teamId, teamName, divisionId, seasonId]
    );

    if (duplicateResult.rows[0]) {
      throw new Error("That team is already registered in this league season and division.");
    }

    await client.query(
      `
      update teams
      set
        season_id = $3,
        division_id = $4,
        name = $5,
        age_group = $6,
        status = $7,
        notes = $8
      where id = $1
        and league_id = $2
      `,
      [
        teamId,
        leagueId,
        seasonId,
        divisionId,
        teamName,
        structure.division_name,
        status,
        notes
      ]
    );

    const actionType =
      existing.status !== "archived" && status === "archived"
        ? "archived"
        : existing.status === "archived" && status !== "archived"
          ? "restored"
          : "updated";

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
      values ($1, $2, $3, $4, $5::jsonb, $6::jsonb)
      `,
      [
        leagueId,
        teamId,
        currentUserId,
        actionType,
        JSON.stringify({
          name: existing.name,
          division: existing.age_group,
          divisionId: existing.division_id,
          season: existing.season_name,
          seasonId: existing.season_id,
          status: existing.status,
          notes: existing.notes
        }),
        JSON.stringify({
          name: teamName,
          division: structure.division_name,
          divisionId,
          season: structure.season_name,
          seasonId,
          status,
          notes
        })
      ]
    );

    if (existing.name !== teamName) {
      await client.query(
        `
        update games
        set opponent = $2
        where opponent_team_id = $1
          and stats_status = 'draft'
        `,
        [teamId, teamName]
      );
    }

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  return { leagueId, teamId };
}

function validateTeamRegistration(
  leagueId: string,
  teamName: string,
  seasonId: string,
  divisionId: string,
  status: string
) {
  if (!leagueId || !teamName || !seasonId || !divisionId) {
    throw new Error("League, team name, division, and season are required.");
  }

  if (teamName.length > 90) {
    throw new Error("Team name must be 90 characters or fewer.");
  }

  if (!statusOptions.has(status)) {
    throw new Error("Choose a valid team status.");
  }
}

async function getRegistrationStructure(
  client: PoolClient,
  leagueId: string,
  seasonId: string,
  divisionId: string,
  allowClosed = false
) {
  const structureResult = await client.query<RegistrationStructureRow>(
    `
    select
      season.id as season_id,
      season.name as season_name,
      division.id as division_id,
      division.name as division_name
    from seasons season
    join divisions division
      on division.season_id = season.id
     and division.league_id = season.league_id
    where season.id = $2
      and division.id = $3
      and season.league_id = $1
      and (
        $4::boolean
        or (
          season.status = 'open'
          and division.status = 'active'
        )
      )
    `,
    [leagueId, seasonId, divisionId, allowClosed]
  );
  const structure = structureResult.rows[0];

  if (!structure) {
    throw new Error("Choose an available season and division from the league registry.");
  }

  return structure;
}
