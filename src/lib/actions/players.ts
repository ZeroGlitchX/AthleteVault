"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { getLeagueEntitlement } from "@/lib/entitlement";
import { getPool, query } from "@/lib/db";
import { userCanManageTeamRoster, userCanUseRosterCsv } from "@/lib/dashboard";

type PlayerRow = {
  id: string;
  athlete_id: string;
  guardian_consent_at: string | null;
};

type ExistingPlayerRow = {
  id: string;
  athlete_id: string;
  jersey: number | null;
};

type TeamAthleteScopeRow = {
  organization_id: string;
  league_id: string | null;
};

type GuardianRow = {
  id: string;
};

type RosterImportRow = {
  playerId: string;
  name: string;
  jersey: number | null;
  position: string | null;
  heightIn: number | null;
  birthdate: string;
  guardianUserId: string | null;
  guardianEmail: string | null;
  guardianConsentRecorded: boolean;
  ageException: boolean;
  skillTags: string[];
  notes: string | null;
};

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export async function updatePlayerProfile(formData: FormData) {
  const currentUser = await getCurrentUser("coach");
  const teamId = String(formData.get("teamId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const jerseyValue = String(formData.get("jersey") ?? "").trim();
  const position = String(formData.get("position") ?? "").trim() || null;
  const heightValue = String(formData.get("heightIn") ?? "").trim();
  const birthdate = String(formData.get("birthdate") ?? "").trim();
  const guardianUserId = String(formData.get("guardianUserId") ?? "") || null;
  const guardianConsentRecorded = formData.get("guardianConsentRecorded") === "on";
  const ageException = formData.get("ageException") === "on";
  const skillTags = parseSkillTags(String(formData.get("skillTags") ?? ""));
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!teamId || !playerId || !name || !datePattern.test(birthdate)) {
    throw new Error("Player name, team, player, and birthdate are required.");
  }

  if (!(await userCanManageTeamRoster(currentUser.id, teamId))) {
    throw new Error("You do not have permission to edit this roster.");
  }

  const playerResult = await query<PlayerRow>(
    `
    select id, athlete_id, guardian_consent_at::text
    from players
    where id = $1 and team_id = $2
    `,
    [playerId, teamId]
  );
  const player = playerResult.rows[0];

  if (!player) {
    throw new Error("Player is not available for this team.");
  }

  const jersey = parseOptionalInteger(jerseyValue, "Jersey", 0, 999);
  const heightIn = parseOptionalInteger(heightValue, "Height", 36, 96);

  if (guardianConsentRecorded && !guardianUserId) {
    throw new Error("Link a guardian before recording guardian consent.");
  }

  if (jersey !== null) {
    const duplicateJerseyResult = await query<{ id: string }>(
      `
      select id
      from players
      where team_id = $1
        and id <> $2
        and jersey = $3
      limit 1
      `,
      [teamId, playerId, jersey]
    );

    if (duplicateJerseyResult.rows[0]) {
      throw new Error("Another player on this roster already uses that jersey number.");
    }
  }

  if (guardianUserId) {
    const guardianResult = await query<{ id: string }>(
      "select id from users where id = $1 and not is_minor",
      [guardianUserId]
    );

    if (!guardianResult.rows[0]) {
      throw new Error("Selected guardian is not available.");
    }
  }

  const consentAt = guardianConsentRecorded
    ? player.guardian_consent_at ?? new Date().toISOString()
    : null;

  const client = await getPool().connect();

  try {
    await client.query("begin");
    await client.query(
      `
      update athletes
      set
        legal_name = $2,
        birthdate = $3,
        updated_at = now()
      where id = $1
      `,
      [player.athlete_id, name, birthdate]
    );
    await client.query(
      `
      update players
      set
        name = $2,
        birthdate = $3
      where athlete_id = $1
      `,
      [player.athlete_id, name, birthdate]
    );
    await client.query(
      `
      update players
      set
        jersey = $3,
        position = $4,
        height_in = $5,
        guardian_user_id = $6,
        guardian_consent_at = $7,
        age_exception = $8,
        skill_tags = $9,
        notes = $10
      where id = $1
        and team_id = $2
      `,
      [
        playerId,
        teamId,
        jersey,
        position,
        heightIn,
        guardianUserId,
        consentAt,
        ageException,
        skillTags,
        notes
      ]
    );

    if (guardianUserId) {
      // Demote any other primary first so switching a player's guardian can't
      // collide with athlete_guardians_one_primary_idx (AV-025); mirrors the
      // claim-accept / onboarding / CSV-import link paths.
      await client.query(
        `
        update athlete_guardians set is_primary = false
        where athlete_id = $1 and guardian_user_id <> $2 and is_primary
        `,
        [player.athlete_id, guardianUserId]
      );
      await client.query(
        `
        insert into athlete_guardians (
          athlete_id,
          guardian_user_id,
          is_primary
        )
        values ($1, $2, true)
        on conflict (athlete_id, guardian_user_id) do update set
          is_primary = excluded.is_primary
        `,
        [player.athlete_id, guardianUserId]
      );
    }

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/roster`);
  revalidatePath(`/teams/${teamId}/roster/${playerId}`);
  revalidatePath(`/teams/${teamId}/roster/${playerId}/edit`);
  redirect(`/teams/${teamId}/roster/${playerId}`);
}

export async function retirePlayerFromRoster(formData: FormData) {
  const currentUser = await getCurrentUser("coach");
  const teamId = String(formData.get("teamId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");
  const retirementNote = String(formData.get("retirementNote") ?? "").trim() || null;

  if (!teamId || !playerId) {
    throw new Error("Choose a player to retire from the active roster.");
  }

  if (retirementNote && retirementNote.length > 240) {
    throw new Error("Retirement note must be 240 characters or fewer.");
  }

  if (!(await userCanManageTeamRoster(currentUser.id, teamId))) {
    throw new Error("You do not have permission to retire players from this roster.");
  }

  const retireResult = await query<{ id: string }>(
    `
    update players
    set
      roster_status = 'retired',
      retired_at = now(),
      retired_by_user_id = $3,
      retirement_note = $4
    where id = $1
      and team_id = $2
      and roster_status = 'active'
    returning id
    `,
    [playerId, teamId, currentUser.id, retirementNote]
  );

  if (!retireResult.rows[0]) {
    throw new Error("Only active players can be retired from the roster.");
  }

  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/roster`);
  revalidatePath(`/teams/${teamId}/roster/${playerId}`);
  revalidatePath(`/teams/${teamId}/roster/${playerId}/edit`);
  redirect(`/teams/${teamId}/roster`);
}

export async function importRosterCsv(formData: FormData) {
  const currentUser = await getCurrentUser("coach");
  const teamId = String(formData.get("teamId") ?? "");
  const file = formData.get("rosterCsv");

  if (!teamId || !(file instanceof File)) {
    throw new Error("Choose a team and CSV file.");
  }

  if (!(await userCanUseRosterCsv(currentUser.id, teamId))) {
    throw new Error("You do not have permission to import this roster.");
  }

  if (file.size > 256_000) {
    throw new Error("Roster CSV must be 256 KB or smaller.");
  }

  const csvText = await file.text();
  const importRows = parseRosterImportCsv(csvText);

  if (importRows.length === 0) {
    throw new Error("Roster CSV has no player rows.");
  }

  const [existingResult, teamScopeResult] = await Promise.all([
    query<ExistingPlayerRow>(
      `
      select id, athlete_id, jersey
      from players
      where team_id = $1 and roster_status = 'active'
      `,
      [teamId]
    ),
    query<TeamAthleteScopeRow>(
      `
      select
        coalesce(league.organization_id, team.organization_id) as organization_id,
        team.league_id
      from teams team
      left join leagues league on league.id = team.league_id
      where team.id = $1
      `,
      [teamId]
    )
  ]);
  const teamScope = teamScopeResult.rows[0];

  if (!teamScope) {
    throw new Error("This team is not available for athlete enrollment.");
  }
  // Capacity: only rows that create NEW players count against the league's
  // purchased blocks (entitlement plan §5); updates to existing players never do.
  if (teamScope.league_id) {
    const entitlement = await getLeagueEntitlement(teamScope.league_id);
    const newPlayerCount = importRows.filter((row) => !row.playerId).length;
    if (
      entitlement &&
      entitlement.state !== "exempt" &&
      newPlayerCount > 0 &&
      entitlement.activePlayers + newPlayerCount > entitlement.capacity
    ) {
      throw new Error(
        `This import adds ${newPlayerCount} players but ${entitlement.leagueName} has ${Math.max(0, entitlement.capacity - entitlement.activePlayers)} of ${entitlement.capacity} roster spots left. Add a block from League Ops first.`
      );
    }
  }
  const existingPlayers = new Map(existingResult.rows.map((player) => [player.id, player]));
  const submittedJerseys = new Map<number, string>();

  for (const row of importRows) {
    if (row.playerId && !existingPlayers.has(row.playerId)) {
      throw new Error(`Player id ${row.playerId} is not on this roster.`);
    }

    if (row.guardianConsentRecorded && !row.guardianUserId && !row.guardianEmail) {
      throw new Error(`Link a guardian before recording consent for ${row.name}.`);
    }

    if (row.jersey !== null) {
      const duplicateRow = submittedJerseys.get(row.jersey);

      if (duplicateRow) {
        throw new Error(`Jersey ${row.jersey} appears more than once in the CSV.`);
      }

      submittedJerseys.set(row.jersey, row.name);

      const duplicateExisting = existingResult.rows.find(
        (player) =>
          player.jersey === row.jersey &&
          (!row.playerId || player.id !== row.playerId) &&
          !importRows.some((candidate) => candidate.playerId === player.id)
      );

      if (duplicateExisting) {
        throw new Error(`Jersey ${row.jersey} is already used by another player.`);
      }
    }
  }

  const resolvedRows = await Promise.all(
    importRows.map(async (row) => ({
      ...row,
      guardianUserId: await resolveGuardianUserId(row.guardianUserId, row.guardianEmail)
    }))
  );

  const client = await getPool().connect();

  try {
    await client.query("begin");

    for (const row of resolvedRows) {
      const playerId = row.playerId || `p_${randomUUID()}`;
      const existingPlayer = row.playerId ? existingPlayers.get(row.playerId) : null;
      const athleteId = existingPlayer?.athlete_id ?? `ath_${randomUUID()}`;
      const consentAt = row.guardianConsentRecorded
        ? existingPlayer
          ? await currentConsentAt(row.playerId, teamId)
          : new Date().toISOString()
        : null;

      await client.query(
        `
        insert into athletes (
          id,
          organization_id,
          league_id,
          legal_name,
          birthdate
        )
        values ($1, $2, $3, $4, $5::date)
        on conflict (id) do update set
          legal_name = excluded.legal_name,
          birthdate = excluded.birthdate,
          updated_at = now()
        `,
        [
          athleteId,
          teamScope.organization_id,
          teamScope.league_id,
          row.name,
          row.birthdate
        ]
      );

      await client.query(
        `
        insert into players (
          id,
          team_id,
          athlete_id,
          guardian_user_id,
          name,
          jersey,
          position,
          height_in,
          birthdate,
          guardian_consent_at,
          age_exception,
          skill_tags,
          notes,
          roster_status,
          retired_at,
          retired_by_user_id,
          retirement_note
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9::date, $10, $11, $12, $13, 'active', null, null, null)
        on conflict (id) do update set
          athlete_id = excluded.athlete_id,
          guardian_user_id = excluded.guardian_user_id,
          name = excluded.name,
          jersey = excluded.jersey,
          position = excluded.position,
          height_in = excluded.height_in,
          birthdate = excluded.birthdate,
          guardian_consent_at = excluded.guardian_consent_at,
          age_exception = excluded.age_exception,
          skill_tags = excluded.skill_tags,
          notes = excluded.notes,
          roster_status = excluded.roster_status,
          retired_at = excluded.retired_at,
          retired_by_user_id = excluded.retired_by_user_id,
          retirement_note = excluded.retirement_note
        where players.team_id = excluded.team_id
        `,
        [
          playerId,
          teamId,
          athleteId,
          row.guardianUserId,
          row.name,
          row.jersey,
          row.position,
          row.heightIn,
          row.birthdate,
          consentAt,
          row.ageException,
          row.skillTags,
          row.notes
        ]
      );

      if (row.guardianUserId) {
        await client.query(
          `
          update athlete_guardians set is_primary = false
          where athlete_id = $1 and guardian_user_id <> $2
          `,
          [athleteId, row.guardianUserId]
        );
        await client.query(
          `
          insert into athlete_guardians (
            athlete_id,
            guardian_user_id,
            is_primary
          )
          values ($1, $2, true)
          on conflict (athlete_id, guardian_user_id) do update set
            is_primary = excluded.is_primary
          `,
          [athleteId, row.guardianUserId]
        );
      }
    }

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/roster`);
  redirect(`/teams/${teamId}/roster`);
}

function parseOptionalInteger(value: string, label: string, min: number, max: number) {
  if (!value) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${label} must be a whole number between ${min} and ${max}.`);
  }

  return parsed;
}

function parseRosterImportCsv(value: string): RosterImportRow[] {
  const rows = parseCsv(value).filter((row) => row.some((cell) => cell.trim()));

  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0].map(normalizeHeader);
  const requiredHeaders = ["name", "birthdate"];

  for (const header of requiredHeaders) {
    if (!headers.includes(header)) {
      throw new Error(`Roster CSV is missing required column: ${header}.`);
    }
  }

  return rows.slice(1).map((row, index) => {
    const rowNumber = index + 2;
    const read = (header: string) => row[headers.indexOf(header)]?.trim() ?? "";
    const name = read("name");
    const birthdate = read("birthdate");

    if (!name || !datePattern.test(birthdate)) {
      throw new Error(`Row ${rowNumber} needs a name and YYYY-MM-DD birthdate.`);
    }

    return {
      playerId: read("player_id"),
      name,
      jersey: parseOptionalInteger(read("jersey"), `Row ${rowNumber} jersey`, 0, 999),
      position: read("position") || null,
      heightIn: parseOptionalInteger(read("height_in"), `Row ${rowNumber} height`, 36, 96),
      birthdate,
      guardianUserId: read("guardian_user_id") || null,
      guardianEmail: read("guardian_email").toLowerCase() || null,
      guardianConsentRecorded: parseCsvBoolean(read("guardian_consent_recorded")),
      ageException: parseCsvBoolean(read("age_exception")),
      skillTags: parseSkillTags(read("skill_tags")),
      notes: read("notes") || null
    };
  });
}

function parseCsv(value: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    const nextChar = value[index + 1];

    if (char === '"' && inQuotes && nextChar === '"') {
      cell += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(cell);
      cell = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && nextChar === "\n") {
        index += 1;
      }

      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }

    cell += char;
  }

  if (inQuotes) {
    throw new Error("Roster CSV has an unterminated quoted field.");
  }

  row.push(cell);
  rows.push(row);

  return rows;
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function parseCsvBoolean(value: string) {
  return ["1", "true", "yes", "y", "on"].includes(value.trim().toLowerCase());
}

async function resolveGuardianUserId(guardianUserId: string | null, guardianEmail: string | null) {
  if (!guardianUserId && !guardianEmail) {
    return null;
  }

  const guardianResult = await query<GuardianRow>(
    `
    select id
    from users
    where not is_minor
      and (
        ($1::text is not null and id = $1)
        or ($2::text is not null and lower(email) = lower($2))
      )
    limit 1
    `,
    [guardianUserId, guardianEmail]
  );

  const guardian = guardianResult.rows[0];

  if (!guardian) {
    throw new Error("One or more guardian references do not match an adult user.");
  }

  return guardian.id;
}

async function currentConsentAt(playerId: string, teamId: string) {
  const playerResult = await query<PlayerRow>(
    "select id, guardian_consent_at::text from players where id = $1 and team_id = $2",
    [playerId, teamId]
  );

  return playerResult.rows[0]?.guardian_consent_at ?? new Date().toISOString();
}

function parseSkillTags(value: string) {
  const seen = new Set<string>();

  return value
    .split(/[,|]/)
    .map((tag) => tag.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""))
    .filter(Boolean)
    .filter((tag) => {
      if (seen.has(tag)) {
        return false;
      }

      seen.add(tag);
      return true;
    });
}
