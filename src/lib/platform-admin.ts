import { query } from "@/lib/db";

export type PlatformMembership = {
  id: number;
  scopeType: string;
  scopeId: string;
  scopeName: string;
  role: string;
};

export type PlatformGuardianChild = {
  athleteId: string;
  name: string;
};

export type PlatformUser = {
  id: string;
  name: string;
  email: string;
  hasExternalIdentity: boolean;
  isPlatformSuperAdmin: boolean;
  isProtected: boolean;
  memberships: PlatformMembership[];
  guardianChildren: PlatformGuardianChild[];
  contentBlockerCount: number;
};

export type PlatformScope = {
  type: "organization" | "league" | "team" | "game";
  id: string;
  name: string;
};

export type PlatformAuditEvent = {
  id: number;
  actorName: string | null;
  targetName: string | null;
  actionType: string;
  scopeType: string | null;
  scopeId: string | null;
  role: string;
  createdAt: string;
};

export type PlatformPlan = {
  id: string;
  name: string;
};

export type PlatformLeague = {
  id: string;
  name: string;
  organizationName: string;
  planId: string | null;
  planName: string;
  subscriptionStatus: string | null;
  adminCount: number;
};

type PlatformUserRow = {
  id: string;
  name: string;
  email: string;
  has_external_identity: boolean;
  is_platform_super_admin: boolean;
  is_protected: boolean;
  memberships: PlatformMembership[] | null;
  guardian_children: PlatformGuardianChild[] | null;
  content_blocker_count: number;
};

type PlatformScopeRow = PlatformScope;

type PlatformAuditRow = {
  id: number;
  actor_name: string | null;
  target_name: string | null;
  action_type: string;
  scope_type: string | null;
  scope_id: string | null;
  role: string;
  created_at: string;
};

type PlatformPlanRow = PlatformPlan;

type PlatformLeagueRow = {
  id: string;
  name: string;
  organization_name: string;
  plan_id: string | null;
  plan_name: string | null;
  subscription_status: string | null;
  admin_count: string;
};

export async function getPlatformAdminData() {
  const [usersResult, scopesResult, auditResult, plansResult, leaguesResult] =
    await Promise.all([
      query<PlatformUserRow>(
        `
      select
        local_user.id,
        local_user.name,
        local_user.email,
        local_user.is_protected,
        exists (
          select 1
          from external_identities identity
          where identity.user_id = local_user.id
        ) as has_external_identity,
        exists (
          select 1
          from platform_roles platform_role
          where platform_role.user_id = local_user.id
            and platform_role.role = 'platform_super_admin'
        ) as is_platform_super_admin,
        coalesce((
          select jsonb_agg(
            jsonb_build_object('athleteId', athlete.id, 'name', athlete.legal_name)
            order by athlete.legal_name
          )
          from athlete_guardians ag
          join athletes athlete on athlete.id = ag.athlete_id
          where ag.guardian_user_id = local_user.id
        ), '[]'::jsonb) as guardian_children,
        (
          (select count(*) from stat_import_batches b where b.created_by_user_id = local_user.id)
          + (select count(*) from stat_correction_requests r where r.requested_by_user_id = local_user.id)
          + (select count(*) from announcements a where a.author_user_id = local_user.id)
          + (select count(*) from parent_data_requests d where d.requested_by_user_id = local_user.id)
        )::int as content_blocker_count,
        coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', membership.id,
              'scopeType', membership.scope_type,
              'scopeId', membership.scope_id,
              'scopeName',
                case membership.scope_type
                  when 'organization' then coalesce(organization.name, membership.scope_id)
                  when 'league' then coalesce(league.name, membership.scope_id)
                  when 'team' then coalesce(team.name, membership.scope_id)
                  when 'game' then coalesce(game.opponent || ' · ' || to_char(game.starts_at, 'Mon DD YYYY'), membership.scope_id)
                  else membership.scope_id
                end,
              'role', membership.role
            )
            order by membership.scope_type, membership.role
          )
          from memberships membership
          left join organizations organization
            on membership.scope_type = 'organization'
           and organization.id = membership.scope_id
          left join leagues league
            on membership.scope_type = 'league'
           and league.id = membership.scope_id
          left join teams team
            on membership.scope_type = 'team'
           and team.id = membership.scope_id
          left join games game
            on membership.scope_type = 'game'
           and game.id = membership.scope_id
          where membership.user_id = local_user.id
        ), '[]'::jsonb) as memberships
      from users local_user
      where not local_user.is_minor
      order by local_user.name, local_user.email
        `
      ),
      query<PlatformScopeRow>(
        `
      select 'organization'::text as type, id, name
      from organizations
      union all
      select 'league'::text as type, id, name
      from leagues
      union all
      select 'team'::text as type, id, name
      from teams
      union all
      select
        'game'::text as type,
        game.id,
        team.name || ' vs ' || game.opponent || ' · ' || to_char(game.starts_at, 'Mon DD YYYY') as name
      from games game
      join teams team on team.id = game.team_id
      order by type, name
        `
      ),
      query<PlatformAuditRow>(
        `
      select
        audit.id,
        actor.name as actor_name,
        target.name as target_name,
        audit.action_type,
        audit.scope_type,
        audit.scope_id,
        audit.role,
        audit.created_at::text
      from platform_admin_audit_events audit
      left join users actor on actor.id = audit.changed_by_user_id
      left join users target on target.id = audit.target_user_id
      order by audit.created_at desc
      limit 50
        `
      ),
      query<PlatformPlanRow>(
        `
      select id, name
      from plans
      where status = 'active'
      order by
        case id when 'beta' then 0 when 'admin' then 1 else 2 end,
        name
        `
      ),
      query<PlatformLeagueRow>(
        `
      select
        league.id,
        league.name,
        organization.name as organization_name,
        subscription.plan_id,
        plan.name as plan_name,
        subscription.subscription_status,
        count(distinct membership.user_id) filter (
          where membership.scope_type = 'league'
            and membership.scope_id = league.id
            and membership.role = 'league_admin'
        )::text as admin_count
      from leagues league
      join organizations organization on organization.id = league.organization_id
      left join account_subscriptions subscription
        on subscription.organization_id = organization.id
      left join plans plan on plan.id = subscription.plan_id
      left join memberships membership
        on membership.scope_type = 'league'
       and membership.scope_id = league.id
       and membership.role = 'league_admin'
      group by league.id, organization.name, subscription.plan_id, plan.name,
        subscription.subscription_status
      order by league.name
        `
      )
    ]);

  return {
    users: usersResult.rows.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      hasExternalIdentity: user.has_external_identity,
      isPlatformSuperAdmin: user.is_platform_super_admin,
      isProtected: user.is_protected,
      memberships: user.memberships ?? [],
      guardianChildren: user.guardian_children ?? [],
      contentBlockerCount: user.content_blocker_count ?? 0
    })),
    scopes: scopesResult.rows,
    plans: plansResult.rows,
    leagues: leaguesResult.rows.map((league) => ({
      id: league.id,
      name: league.name,
      organizationName: league.organization_name,
      planId: league.plan_id,
      planName: league.plan_name ?? "Unassigned",
      subscriptionStatus: league.subscription_status,
      adminCount: Number(league.admin_count)
    })),
    auditEvents: auditResult.rows.map((event) => ({
      id: event.id,
      actorName: event.actor_name,
      targetName: event.target_name,
      actionType: event.action_type,
      scopeType: event.scope_type,
      scopeId: event.scope_id,
      role: event.role,
      createdAt: event.created_at
    }))
  };
}
