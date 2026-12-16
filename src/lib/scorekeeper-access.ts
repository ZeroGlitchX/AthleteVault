import { createHash } from "node:crypto";
import { query } from "@/lib/db";

export type ScorekeeperAccessData = {
  token: string;
  available: boolean;
  unavailableReason: string | null;
  gameId: string | null;
  teamId: string | null;
  teamName: string | null;
  opponent: string | null;
  startsAt: string | null;
  expiresAt: string | null;
  scorekeeperName: string | null;
};

export type GeneratedScorekeeperLink = {
  gameId: string;
  href: string;
};

type AccessTokenRow = {
  id: string;
  game_id: string;
  team_id: string;
  team_name: string;
  opponent: string;
  starts_at: string;
  expires_at: string;
  revoked_at: string | null;
  claimed_at: string | null;
  scorekeeper_name: string | null;
};

type AccessRevealRow = {
  game_id: string;
  cleartext_token: string;
};

export function hashScorekeeperToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function consumeScorekeeperAccessReveal(
  teamId: string,
  revealId: string
): Promise<GeneratedScorekeeperLink | null> {
  const result = await query<AccessRevealRow>(
    `
    update scorekeeper_access_reveals
    set consumed_at = now()
    where id = $1
      and team_id = $2
      and consumed_at is null
      and expires_at > now()
      and exists (
        select 1
        from scorekeeper_access_tokens skat
        where skat.id = scorekeeper_access_reveals.access_token_id
          and skat.revoked_at is null
          and skat.claimed_at is null
          and skat.expires_at > now()
      )
    returning game_id, cleartext_token
    `,
    [revealId, teamId]
  );
  const reveal = result.rows[0];

  if (!reveal) {
    return null;
  }

  return {
    gameId: reveal.game_id,
    href: `/scorekeeper-access/${reveal.cleartext_token}`
  };
}

export async function getScorekeeperAccessData(token: string): Promise<ScorekeeperAccessData> {
  const tokenHash = hashScorekeeperToken(token);
  const result = await query<AccessTokenRow>(
    `
    select
      skat.id,
      skat.game_id,
      skat.team_id,
      t.name as team_name,
      g.opponent,
      g.starts_at::text,
      skat.expires_at::text,
      skat.revoked_at::text,
      skat.claimed_at::text,
      scorekeeper.name as scorekeeper_name
    from scorekeeper_access_tokens skat
    join games g on g.id = skat.game_id and g.team_id = skat.team_id
    join teams t on t.id = skat.team_id
    left join users scorekeeper on scorekeeper.id = skat.claimed_by_user_id
    where skat.token_hash = $1
    `,
    [tokenHash]
  );
  const access = result.rows[0];

  if (!access) {
    return unavailable(token, "This scorekeeper link does not exist.");
  }

  if (access.revoked_at) {
    return {
      ...baseAccess(token, access),
      available: false,
      unavailableReason: "This scorekeeper link was revoked."
    };
  }

  if (access.claimed_at) {
    return {
      ...baseAccess(token, access),
      available: false,
      unavailableReason: "This scorekeeper link was already claimed."
    };
  }

  if (new Date(access.expires_at).getTime() <= Date.now()) {
    return {
      ...baseAccess(token, access),
      available: false,
      unavailableReason: "This scorekeeper link has expired."
    };
  }

  return {
    ...baseAccess(token, access),
    available: true,
    unavailableReason: null
  };
}

function baseAccess(token: string, access: AccessTokenRow): ScorekeeperAccessData {
  return {
    token,
    available: false,
    unavailableReason: null,
    gameId: access.game_id,
    teamId: access.team_id,
    teamName: access.team_name,
    opponent: access.opponent,
    startsAt: access.starts_at,
    expiresAt: access.expires_at,
    scorekeeperName: access.scorekeeper_name
  };
}

function unavailable(token: string, reason: string): ScorekeeperAccessData {
  return {
    token,
    available: false,
    unavailableReason: reason,
    gameId: null,
    teamId: null,
    teamName: null,
    opponent: null,
    startsAt: null,
    expiresAt: null,
    scorekeeperName: null
  };
}
