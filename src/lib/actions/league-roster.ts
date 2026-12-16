"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { getCurrentUser } from "@/lib/current-user";
import { getPool } from "@/lib/db";
import { userCanManageLeague } from "@/lib/dashboard";

export type PlayerTransferState = {
  status: "idle" | "success" | "error";
  message: string;
};

type PlayerRow = {
  id: string;
  name: string;
  team_id: string;
  athlete_id: string;
  guardian_user_id: string | null;
};

type TeamRow = {
  id: string;
  name: string;
  season_id: string | null;
  division_id: string | null;
  status: string;
};

export async function transferLeaguePlayer(
  _previousState: PlayerTransferState,
  formData: FormData
): Promise<PlayerTransferState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const fromTeamId = String(formData.get("fromTeamId") ?? "");
    const playerId = String(formData.get("playerId") ?? "");
    const toTeamId = String(formData.get("toTeamId") ?? "");

    if (!leagueId || !fromTeamId || !playerId || !toTeamId) {
      throw new Error("League, player, and both teams are required.");
    }

    if (fromTeamId === toTeamId) {
      throw new Error("Choose a different destination team.");
    }

    if (!(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("You do not have permission to manage rosters for this league.");
    }

    const client = await getPool().connect();
    let destinationName = "";

    try {
      await client.query("begin");

      const player = await lockPlayer(client, playerId);

      if (player.team_id !== fromTeamId) {
        throw new Error("This player is no longer on the originating team. Refresh and retry.");
      }

      const fromTeam = await lockLeagueTeam(client, leagueId, fromTeamId);
      const toTeam = await lockLeagueTeam(client, leagueId, toTeamId);
      destinationName = toTeam.name;

      if (toTeam.status === "archived") {
        throw new Error("Restore the destination team before transferring players to it.");
      }

      if (toTeam.season_id !== fromTeam.season_id) {
        throw new Error("Players can only transfer between teams in the same season.");
      }

      if (
        fromTeam.division_id &&
        toTeam.division_id &&
        fromTeam.division_id !== toTeam.division_id
      ) {
        throw new Error("Choose a destination team in the same division.");
      }

      const clash = await client.query(
        `
        select 1
        from players existing
        where existing.team_id = $1
          and existing.athlete_id = $2
          and existing.roster_status = 'active'
          and existing.id <> $3
        limit 1
        `,
        [toTeamId, player.athlete_id, playerId]
      );

      if (clash.rows[0]) {
        throw new Error("This athlete already has an active roster spot on the destination team.");
      }

      // Move the roster spot. Jersey, guardian link, and recorded consent travel with it.
      await client.query(`update players set team_id = $2 where id = $1`, [playerId, toTeamId]);

      // Keep any originating pool registration pointed at the player's current team,
      // so the registration pool's "on roster" view does not show a stale team.
      await client.query(
        `
        update player_registrations
        set assigned_team_id = $3, updated_at = now()
        where assigned_player_id = $1
          and league_id = $2
        `,
        [playerId, leagueId, toTeamId]
      );

      // Carry the guardian's parent portal access to the new team. Only drop the old-team
      // access if the guardian has no other active players left on the originating team.
      if (player.guardian_user_id) {
        await client.query(
          `
          insert into memberships (user_id, scope_type, scope_id, role)
          values ($1, 'team', $2, 'parent')
          on conflict (user_id, scope_type, scope_id, role) do nothing
          `,
          [player.guardian_user_id, toTeamId]
        );
        await client.query(
          `
          delete from memberships
          where user_id = $1
            and scope_type = 'team'
            and scope_id = $2
            and role = 'parent'
            and not exists (
              select 1
              from players other
              where other.team_id = $2
                and other.guardian_user_id = $1
                and other.roster_status = 'active'
            )
          `,
          [player.guardian_user_id, fromTeamId]
        );
      }

      await recordTransferAudit(client, {
        leagueId,
        teamId: fromTeamId,
        changedByUserId: currentUser.id,
        previousValues: { team_id: fromTeamId, player_id: playerId, player_name: player.name },
        newValues: { event: "player_transferred_out", player_id: playerId, to_team_id: toTeamId }
      });
      await recordTransferAudit(client, {
        leagueId,
        teamId: toTeamId,
        changedByUserId: currentUser.id,
        previousValues: { team_id: fromTeamId, player_id: playerId, player_name: player.name },
        newValues: { event: "player_transferred_in", player_id: playerId, from_team_id: fromTeamId }
      });

      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidatePath(`/leagues/${leagueId}/admin`);
    revalidatePath(`/leagues/${leagueId}/admin/registrations`);
    revalidatePath(`/leagues/${leagueId}/admin/privacy/roster-readiness/${fromTeamId}`);
    revalidatePath(`/leagues/${leagueId}/admin/privacy/roster-readiness/${toTeamId}`);
    revalidatePath(`/teams/${fromTeamId}/roster`);
    revalidatePath(`/teams/${toTeamId}/roster`);
    return { status: "success", message: `Player transferred to ${destinationName}.` };
  } catch (error) {
    return errorState(error, "Player could not be transferred.");
  }
}

async function lockPlayer(client: PoolClient, playerId: string) {
  const result = await client.query<PlayerRow>(
    `
    select id, name, team_id, athlete_id, guardian_user_id
    from players
    where id = $1
    for update
    `,
    [playerId]
  );
  const player = result.rows[0];

  if (!player) {
    throw new Error("Player is not available.");
  }

  return player;
}

async function lockLeagueTeam(client: PoolClient, leagueId: string, teamId: string) {
  const result = await client.query<TeamRow>(
    `
    select id, name, season_id, division_id, status
    from teams
    where id = $1
      and league_id = $2
    for update
    `,
    [teamId, leagueId]
  );
  const team = result.rows[0];

  if (!team) {
    throw new Error("Team is not available in this league.");
  }

  return team;
}

async function recordTransferAudit(
  client: PoolClient,
  event: {
    leagueId: string;
    teamId: string;
    changedByUserId: string;
    previousValues: Record<string, unknown>;
    newValues: Record<string, unknown>;
  }
) {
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
    values ($1, $2, $3, 'updated', $4, $5)
    `,
    [
      event.leagueId,
      event.teamId,
      event.changedByUserId,
      JSON.stringify(event.previousValues),
      JSON.stringify(event.newValues)
    ]
  );
}

function errorState(error: unknown, fallback: string): PlayerTransferState {
  return {
    status: "error",
    message: error instanceof Error ? error.message : fallback
  };
}
