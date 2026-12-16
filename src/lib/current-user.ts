import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAuthProvider } from "@/lib/auth-config";
import { getBreakGlassUser } from "@/lib/break-glass";
import { resolveClerkUser } from "@/lib/clerk-identity";
import { query } from "@/lib/db";
import {
  DEMO_COOKIE_NAME,
  isDemoLeagueEnabled,
  isDemoUserId
} from "@/lib/demo-league";

export type CurrentUserIntent =
  | "coach"
  | "parent"
  | "spectator"
  | "scorekeeper"
  | "admin"
  | "platform-admin";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  intent: CurrentUserIntent;
  authMethod: "local" | "clerk" | "break_glass" | "demo";
};

export type UserEntryPoints = {
  coachTeamId: string | null;
  coachTeamCount: number;
  teamAdminTeamId: string | null;
  teamAdminTeamCount: number;
  leagueAdminLeagueId: string | null;
  leagueAdminLeagueCount: number;
  hasParentAccess: boolean;
  hasScorekeeperAccess: boolean;
  scorekeeperGameId: string | null;
  scorekeeperGameCount: number;
  scorekeeperTeamId: string | null;
  hasPlatformAdminAccess: boolean;
};

type SessionUserRow = {
  id: string;
  name: string;
  email: string;
};

type UserEntryPointRow = {
  coach_team_id: string | null;
  coach_team_count: number;
  team_admin_team_id: string | null;
  team_admin_team_count: number;
  league_admin_league_id: string | null;
  league_admin_league_count: number;
  has_parent_access: boolean;
  has_scorekeeper_access: boolean;
  scorekeeper_game_id: string | null;
  scorekeeper_game_count: number;
  scorekeeper_team_id: string | null;
  has_platform_admin_access: boolean;
};

export const SESSION_COOKIE_NAME = "athletevault_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7;

export const MOCK_USER_IDS = {
  admin: "u_kyle",
  coach: "u_kyle",
  spectator: "u_chen",
  scorekeeper: "u_sam"
} as const;

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getOptionalCurrentUser(
  intent: CurrentUserIntent = "coach"
): Promise<CurrentUser | null> {
  const breakGlassUser = await getBreakGlassUser();

  if (breakGlassUser) {
    return {
      id: breakGlassUser.id,
      name: breakGlassUser.name,
      email: breakGlassUser.email,
      intent,
      authMethod: "break_glass"
    };
  }

  if (isDemoLeagueEnabled() || process.env.NODE_ENV === "development") {
    const cookieStore = await cookies();
    const demoToken = cookieStore.get(DEMO_COOKIE_NAME)?.value;

    if (demoToken) {
      const demoUser = await resolveSessionUser(demoToken);

      // Only the fixed demo personas can authenticate through this cookie in
      // production. Development additionally accepts any fixture user, which
      // is the backdoor automated verification uses (mint an auth_sessions
      // row, set this cookie).
      if (
        demoUser &&
        (isDemoUserId(demoUser.id) || process.env.NODE_ENV === "development")
      ) {
        return {
          id: demoUser.id,
          name: demoUser.name,
          email: demoUser.email,
          intent,
          authMethod: "demo"
        };
      }
    }
  }

  if (getAuthProvider() === "clerk") {
    // Fail closed: a Clerk SDK error (token-refresh loop from a stale cookie,
    // transient provider outage, unverified-email guard) must read as
    // "signed out" — never crash the page into the error boundary. The user
    // lands on /login and can establish a fresh session.
    let user = null;
    try {
      user = await resolveClerkUser();
    } catch (error) {
      console.error(
        "clerk session resolution failed; treating request as signed out",
        error instanceof Error ? error.message : error
      );
    }

    return user
      ? {
          id: user.id,
          name: user.name,
          email: user.email,
          intent,
          authMethod: "clerk"
        }
      : null;
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const user = await resolveSessionUser(token);

  if (!user) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    intent,
    authMethod: "local"
  };
}

async function resolveSessionUser(token: string) {
  const sessionResult = await query<SessionUserRow>(
    `
    select u.id, u.name, u.email
    from auth_sessions auth_session
    join users u on u.id = auth_session.user_id
    where auth_session.token_hash = $1
      and auth_session.expires_at > now()
    limit 1
    `,
    [hashSessionToken(token)]
  );
  return sessionResult.rows[0] ?? null;
}

export async function getCurrentUser(
  intent: CurrentUserIntent = "coach"
): Promise<CurrentUser> {
  const currentUser = await getOptionalCurrentUser(intent);

  if (!currentUser) {
    redirect("/login");
  }

  if (intent !== "spectator") {
    const entryPoints = await getUserEntryPoints(currentUser.id);

    if (!userSupportsIntent(intent, entryPoints)) {
      redirect(resolveDefaultEntryPoint(entryPoints));
    }
  }

  return currentUser;
}

export async function getUserEntryPoints(userId: string): Promise<UserEntryPoints> {
  const entryPointResult = await query<UserEntryPointRow>(
    `
    select
      (
        select team.id
        from teams team
        join memberships membership
          on membership.user_id = $1
         and membership.scope_type = 'team'
         and membership.scope_id = team.id
         and membership.role in ('team_head_coach', 'team_assistant_coach')
        order by
          membership.id,
          team.name
        limit 1
      ) as coach_team_id,
      (
        select count(distinct team.id)::int
        from teams team
        join memberships membership
          on membership.user_id = $1
         and membership.scope_type = 'team'
         and membership.scope_id = team.id
         and membership.role in ('team_head_coach', 'team_assistant_coach')
      ) as coach_team_count,
      (
        select team.id
        from teams team
        where exists (
          select 1
          from memberships membership
          where membership.user_id = $1
            and (
              (
                membership.scope_type = 'team'
                and membership.scope_id = team.id
                and membership.role = 'team_head_coach'
              )
              or (
                membership.scope_type = 'organization'
                and membership.scope_id = team.organization_id
                and membership.role in ('org_owner', 'org_admin')
              )
              or (
                membership.scope_type = 'league'
                and membership.scope_id = team.league_id
                and membership.role = 'league_admin'
              )
            )
        )
        order by
          case when exists (
            select 1
            from memberships direct_membership
            where direct_membership.user_id = $1
              and direct_membership.scope_type = 'team'
              and direct_membership.scope_id = team.id
              and direct_membership.role = 'team_head_coach'
          ) then 0 else 1 end,
          (
            select min(direct_membership.id)
            from memberships direct_membership
            where direct_membership.user_id = $1
              and direct_membership.scope_type = 'team'
              and direct_membership.scope_id = team.id
              and direct_membership.role = 'team_head_coach'
          ) nulls last,
          team.name
        limit 1
      ) as team_admin_team_id,
      (
        select count(distinct team.id)::int
        from teams team
        where exists (
          select 1
          from memberships membership
          where membership.user_id = $1
            and (
              (
                membership.scope_type = 'team'
                and membership.scope_id = team.id
                and membership.role = 'team_head_coach'
              )
              or (
                membership.scope_type = 'organization'
                and membership.scope_id = team.organization_id
                and membership.role in ('org_owner', 'org_admin')
              )
              or (
                membership.scope_type = 'league'
                and membership.scope_id = team.league_id
                and membership.role = 'league_admin'
              )
            )
        )
      ) as team_admin_team_count,
      (
        select membership.scope_id
        from memberships membership
        join leagues league
          on membership.scope_type = 'league'
         and membership.scope_id = league.id
        where membership.user_id = $1
          and membership.role = 'league_admin'
        order by league.name
        limit 1
      ) as league_admin_league_id,
      (
        select count(distinct membership.scope_id)::int
        from memberships membership
        join leagues league
          on membership.scope_type = 'league'
         and membership.scope_id = league.id
        where membership.user_id = $1
          and membership.role = 'league_admin'
      ) as league_admin_league_count,
      exists (
        select 1
        from memberships membership
        where membership.user_id = $1
          and membership.scope_type = 'team'
          and membership.role = 'parent'
      ) as has_parent_access,
      exists (
        select 1
        from memberships membership
        where membership.user_id = $1
          and membership.scope_type = 'game'
          and membership.role = 'game_scorekeeper'
      ) as has_scorekeeper_access,
      (
        select game.id
        from memberships membership
        join games game
          on membership.scope_type = 'game'
         and membership.scope_id = game.id
        where membership.user_id = $1
          and membership.role = 'game_scorekeeper'
        order by
          case when game.starts_at >= now() then 0 else 1 end,
          abs(extract(epoch from game.starts_at - now()))
        limit 1
      ) as scorekeeper_game_id,
      (
        select count(distinct game.id)::int
        from memberships membership
        join games game
          on membership.scope_type = 'game'
         and membership.scope_id = game.id
        where membership.user_id = $1
          and membership.role = 'game_scorekeeper'
      ) as scorekeeper_game_count,
      (
        select game.team_id
        from memberships membership
        join games game
          on membership.scope_type = 'game'
         and membership.scope_id = game.id
        where membership.user_id = $1
          and membership.role = 'game_scorekeeper'
        order by
          case when game.starts_at >= now() then 0 else 1 end,
          abs(extract(epoch from game.starts_at - now()))
        limit 1
      ) as scorekeeper_team_id
      ,
      exists (
        select 1
        from platform_roles platform_role
        where platform_role.user_id = $1
          and platform_role.role = 'platform_super_admin'
      ) as has_platform_admin_access
    `,
    [userId]
  );
  const entryPoints = entryPointResult.rows[0];

  return {
    coachTeamId: entryPoints?.coach_team_id ?? null,
    coachTeamCount: entryPoints?.coach_team_count ?? 0,
    teamAdminTeamId: entryPoints?.team_admin_team_id ?? null,
    teamAdminTeamCount: entryPoints?.team_admin_team_count ?? 0,
    leagueAdminLeagueId: entryPoints?.league_admin_league_id ?? null,
    leagueAdminLeagueCount: entryPoints?.league_admin_league_count ?? 0,
    hasParentAccess: entryPoints?.has_parent_access ?? false,
    hasScorekeeperAccess: entryPoints?.has_scorekeeper_access ?? false,
    scorekeeperGameId: entryPoints?.scorekeeper_game_id ?? null,
    scorekeeperGameCount: entryPoints?.scorekeeper_game_count ?? 0,
    scorekeeperTeamId: entryPoints?.scorekeeper_team_id ?? null,
    hasPlatformAdminAccess: entryPoints?.has_platform_admin_access ?? false
  };
}

function userSupportsIntent(intent: CurrentUserIntent, entryPoints: UserEntryPoints) {
  if (intent === "coach") {
    return Boolean(entryPoints.hasPlatformAdminAccess || entryPoints.coachTeamId);
  }

  if (intent === "admin") {
    return Boolean(
      entryPoints.hasPlatformAdminAccess ||
        entryPoints.teamAdminTeamId ||
        entryPoints.leagueAdminLeagueId
    );
  }

  if (intent === "parent") {
    return entryPoints.hasParentAccess;
  }

  if (intent === "scorekeeper") {
    return entryPoints.hasScorekeeperAccess;
  }

  if (intent === "platform-admin") {
    return entryPoints.hasPlatformAdminAccess;
  }

  return true;
}

function resolveDefaultEntryPoint(entryPoints: UserEntryPoints) {
  if (hasMultipleWorkspaceChoices(entryPoints)) {
    return "/workspaces";
  }

  if (entryPoints.hasPlatformAdminAccess) {
    return "/platform-admin";
  }

  if (entryPoints.coachTeamId) {
    return `/teams/${entryPoints.coachTeamId}`;
  }

  if (entryPoints.hasParentAccess) {
    return "/parent";
  }

  if (entryPoints.leagueAdminLeagueId) {
    return `/leagues/${entryPoints.leagueAdminLeagueId}/admin`;
  }

  if (entryPoints.scorekeeperTeamId && entryPoints.scorekeeperGameId) {
    return `/teams/${entryPoints.scorekeeperTeamId}/games/${entryPoints.scorekeeperGameId}/scorekeeper`;
  }

  return "/login";
}

export function hasMultipleWorkspaceChoices(entryPoints: UserEntryPoints) {
  const teamChoiceCount = Math.max(
    entryPoints.coachTeamCount,
    entryPoints.teamAdminTeamCount
  );
  const choiceCount =
    (entryPoints.hasPlatformAdminAccess ? 1 : 0) +
    entryPoints.leagueAdminLeagueCount +
    teamChoiceCount +
    (entryPoints.hasParentAccess ? 1 : 0) +
    entryPoints.scorekeeperGameCount;

  return choiceCount > 1;
}
