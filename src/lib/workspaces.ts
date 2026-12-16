import { query } from "@/lib/db";

export type WorkspaceHomeData = {
  coachedTeams: WorkspaceTeam[];
  leagueAdminLeagues: WorkspaceLeague[];
  parentTeamCount: number;
  platformAdmin: boolean;
  scorekeeperGames: WorkspaceScorekeeperGame[];
};

export type WorkspaceTeam = {
  id: string;
  name: string;
  role: "team_head_coach" | "team_assistant_coach";
  leagueId: string | null;
  leagueName: string | null;
  organizationName: string;
  canManageTeam: boolean;
};

export type WorkspaceLeague = {
  id: string;
  name: string;
  organizationName: string;
};

export type WorkspaceScorekeeperGame = {
  gameId: string;
  teamId: string;
  teamName: string;
  opponent: string;
  startsAt: string;
  leagueName: string | null;
};

type TeamRow = {
  id: string;
  name: string;
  role: "team_head_coach" | "team_assistant_coach";
  league_id: string | null;
  league_name: string | null;
  organization_name: string;
  can_manage_team: boolean;
};

type LeagueRow = {
  id: string;
  name: string;
  organization_name: string;
};

type ParentRow = {
  parent_team_count: number;
};

type PlatformRow = {
  platform_admin: boolean;
};

type ScorekeeperGameRow = {
  game_id: string;
  team_id: string;
  team_name: string;
  opponent: string;
  starts_at: string;
  league_name: string | null;
};

export async function getWorkspaceHomeData(userId: string): Promise<WorkspaceHomeData> {
  const [
    coachedTeamsResult,
    leagueAdminLeaguesResult,
    parentResult,
    platformResult,
    scorekeeperGamesResult
  ] = await Promise.all([
    query<TeamRow>(
      `
      select
        team.id,
        team.name,
        league.id as league_id,
        league.name as league_name,
        organization.name as organization_name,
        case
          when bool_or(membership.role = 'team_head_coach') then 'team_head_coach'
          else 'team_assistant_coach'
        end as role,
        bool_or(membership.role = 'team_head_coach') as can_manage_team
      from memberships membership
      join teams team
        on membership.scope_type = 'team'
       and membership.scope_id = team.id
      join organizations organization on organization.id = team.organization_id
      left join leagues league on league.id = team.league_id
      where membership.user_id = $1
        and membership.role in ('team_head_coach', 'team_assistant_coach')
      group by team.id, team.name, league.id, league.name, organization.name
      order by
        case when bool_or(membership.role = 'team_head_coach') then 0 else 1 end,
        team.name
      `,
      [userId]
    ),
    query<LeagueRow>(
      `
      select league.id, league.name, organization.name as organization_name
      from memberships membership
      join leagues league
        on membership.scope_type = 'league'
       and membership.scope_id = league.id
      join organizations organization on organization.id = league.organization_id
      where membership.user_id = $1
        and membership.role = 'league_admin'
      order by league.name
      `,
      [userId]
    ),
    query<ParentRow>(
      `
      select count(distinct membership.scope_id)::int as parent_team_count
      from memberships membership
      where membership.user_id = $1
        and membership.scope_type = 'team'
        and membership.role = 'parent'
      `,
      [userId]
    ),
    query<PlatformRow>(
      `
      select exists (
        select 1
        from platform_roles platform_role
        where platform_role.user_id = $1
          and platform_role.role = 'platform_super_admin'
      ) as platform_admin
      `,
      [userId]
    ),
    query<ScorekeeperGameRow>(
      `
      select
        game.id as game_id,
        team.id as team_id,
        team.name as team_name,
        game.opponent,
        game.starts_at::text as starts_at,
        league.name as league_name
      from memberships membership
      join games game
        on membership.scope_type = 'game'
       and membership.scope_id = game.id
      join teams team on team.id = game.team_id
      left join leagues league on league.id = team.league_id
      where membership.user_id = $1
        and membership.role = 'game_scorekeeper'
      order by
        case when game.starts_at >= now() then 0 else 1 end,
        abs(extract(epoch from game.starts_at - now()))
      limit 8
      `,
      [userId]
    )
  ]);

  return {
    coachedTeams: coachedTeamsResult.rows.map((team) => ({
      id: team.id,
      name: team.name,
      role: team.role,
      leagueId: team.league_id,
      leagueName: team.league_name,
      organizationName: team.organization_name,
      canManageTeam: team.can_manage_team
    })),
    leagueAdminLeagues: leagueAdminLeaguesResult.rows.map((league) => ({
      id: league.id,
      name: league.name,
      organizationName: league.organization_name
    })),
    parentTeamCount: parentResult.rows[0]?.parent_team_count ?? 0,
    platformAdmin: platformResult.rows[0]?.platform_admin ?? false,
    scorekeeperGames: scorekeeperGamesResult.rows.map((game) => ({
      gameId: game.game_id,
      teamId: game.team_id,
      teamName: game.team_name,
      opponent: game.opponent,
      startsAt: game.starts_at,
      leagueName: game.league_name
    }))
  };
}
