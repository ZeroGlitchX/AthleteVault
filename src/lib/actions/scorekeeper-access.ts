"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";
import { userCanManageTeamSchedule } from "@/lib/dashboard";
import { hashScorekeeperToken } from "@/lib/scorekeeper-access";

type GameAccessRow = {
  id: string;
  team_id: string;
  stats_status: string;
};

type ClaimAccessRow = {
  id: string;
  game_id: string;
  team_id: string;
};

type ExistingScorekeeperRow = {
  user_id: string;
};

type AdultUserRow = {
  id: string;
};

export async function generateScorekeeperAccessLink(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");

  if (!teamId || !gameId) {
    throw new Error("Choose a game before generating scorekeeper access.");
  }

  if (!(await userCanManageTeamSchedule(currentUser.id, teamId))) {
    throw new Error("You do not have permission to manage scorekeeper access for this team.");
  }

  const game = await getGameForAccess(teamId, gameId);

  if (!["draft", "capturing"].includes(game.stats_status)) {
    throw new Error("Scorekeeper links can only be generated for draft or capturing games.");
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashScorekeeperToken(token);
  const accessTokenId = `skat_${randomUUID()}`;
  const revealId = `skar_${randomUUID()}`;

  await query(
    `
    update scorekeeper_access_tokens
    set revoked_at = now(),
        revoked_by_user_id = $3
    where team_id = $1
      and game_id = $2
      and revoked_at is null
      and claimed_at is null
    `,
    [teamId, gameId, currentUser.id]
  );

  await query(
    `
    insert into scorekeeper_access_tokens (
      id,
      game_id,
      team_id,
      token_hash,
      created_by_user_id,
      expires_at
    )
    values ($1, $2, $3, $4, $5, now() + interval '12 hours')
    `,
    [accessTokenId, gameId, teamId, tokenHash, currentUser.id]
  );

  await query(
    `
    insert into scorekeeper_access_reveals (
      id,
      access_token_id,
      game_id,
      team_id,
      cleartext_token,
      created_by_user_id,
      expires_at
    )
    values ($1, $2, $3, $4, $5, $6, now() + interval '10 minutes')
    `,
    [revealId, accessTokenId, gameId, teamId, token, currentUser.id]
  );

  revalidatePath(`/teams/${teamId}/admin`);
  redirect(`/teams/${teamId}/admin?scorekeeperReveal=${revealId}`);
}

export async function revokeScorekeeperAccessLinks(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");

  if (!teamId || !gameId) {
    throw new Error("Choose a game before revoking scorekeeper access.");
  }

  if (!(await userCanManageTeamSchedule(currentUser.id, teamId))) {
    throw new Error("You do not have permission to manage scorekeeper access for this team.");
  }

  await getGameForAccess(teamId, gameId);

  await query(
    `
    update scorekeeper_access_tokens
    set revoked_at = now(),
        revoked_by_user_id = $3
    where team_id = $1
      and game_id = $2
      and revoked_at is null
      and claimed_at is null
    `,
    [teamId, gameId, currentUser.id]
  );

  revalidatePath(`/teams/${teamId}/admin`);
  redirect(`/teams/${teamId}/admin`);
}

export async function claimScorekeeperAccess(formData: FormData) {
  const currentUser = await getCurrentUser("spectator");
  const token = String(formData.get("token") ?? "");
  const tokenHash = hashScorekeeperToken(token);

  const adultResult = await query<AdultUserRow>(
    "select id from users where id = $1 and not is_minor",
    [currentUser.id]
  );

  if (!adultResult.rows[0]) {
    throw new Error("Only adult users can claim scorekeeper access.");
  }

  const accessResult = await query<ClaimAccessRow>(
    `
    select id, game_id, team_id
    from scorekeeper_access_tokens
    where token_hash = $1
      and revoked_at is null
      and claimed_at is null
      and expires_at > now()
    `,
    [tokenHash]
  );
  const access = accessResult.rows[0];

  if (!access) {
    throw new Error("This scorekeeper link is no longer available.");
  }

  const existingResult = await query<ExistingScorekeeperRow>(
    `
    select user_id
    from (
      select m.user_id
      from memberships m
      where m.scope_type = 'game'
        and m.scope_id = $1
        and m.role = 'game_scorekeeper'
      union all
      select gss.scorekeeper_user_id as user_id
      from game_stat_sessions gss
      where gss.game_id = $1
        and gss.team_id = $2
        and gss.scorekeeper_user_id is not null
    ) coverage
    where user_id <> $3
    limit 1
    `,
    [access.game_id, access.team_id, currentUser.id]
  );

  if (existingResult.rows[0]) {
    throw new Error("This game already has scorekeeper coverage.");
  }

  await query(
    `
    insert into memberships (user_id, scope_type, scope_id, role)
    values ($1, 'game', $2, 'game_scorekeeper')
    on conflict do nothing
    `,
    [currentUser.id, access.game_id]
  );

  await query(
    `
    insert into game_stat_sessions (game_id, team_id, scorekeeper_user_id)
    values ($1, $2, $3)
    on conflict (game_id, team_id) do update
    set scorekeeper_user_id = coalesce(game_stat_sessions.scorekeeper_user_id, excluded.scorekeeper_user_id)
    `,
    [access.game_id, access.team_id, currentUser.id]
  );

  await query(
    `
    update scorekeeper_access_tokens
    set claimed_at = now(),
        claimed_by_user_id = $2
    where id = $1
    `,
    [access.id, currentUser.id]
  );

  revalidatePath(`/teams/${access.team_id}/admin`);
  revalidatePath(`/teams/${access.team_id}/games/${access.game_id}/scorekeeper`);
  redirect(`/teams/${access.team_id}/games/${access.game_id}/scorekeeper`);
}

async function getGameForAccess(teamId: string, gameId: string) {
  const result = await query<GameAccessRow>(
    "select id, team_id, stats_status from games where id = $1 and team_id = $2",
    [gameId, teamId]
  );
  const game = result.rows[0];

  if (!game) {
    throw new Error("Game is not available for scorekeeper access.");
  }

  return game;
}
