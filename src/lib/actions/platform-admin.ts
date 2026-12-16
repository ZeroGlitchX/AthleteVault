"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PoolClient } from "pg";
import { getCurrentUser } from "@/lib/current-user";
import { getPool } from "@/lib/db";
import { pickFreeLeagueSlug } from "@/lib/public-league";

type MembershipRole =
  | "org_owner"
  | "org_admin"
  | "league_admin"
  | "game_scorekeeper"
  | "team_head_coach"
  | "team_assistant_coach"
  | "parent";

type ScopeType = "organization" | "league" | "team" | "game";

const roleScopes: Record<MembershipRole, ScopeType> = {
  org_owner: "organization",
  org_admin: "organization",
  league_admin: "league",
  game_scorekeeper: "game",
  team_head_coach: "team",
  team_assistant_coach: "team",
  parent: "team"
};

export type PlatformLeagueCreateState = {
  status: "idle" | "error";
  message: string;
};

export async function createPlatformLeague(
  _previousState: PlatformLeagueCreateState,
  formData: FormData
): Promise<PlatformLeagueCreateState> {
  const currentUser = await getCurrentUser("platform-admin");
  const leagueName = String(formData.get("leagueName") ?? "").trim();
  const operatorName =
    String(formData.get("operatorName") ?? "").trim() || `${leagueName} Operator`;
  const seasonName = String(formData.get("seasonName") ?? "").trim();
  const startsOnValue = String(formData.get("startsOn") ?? "");
  const endsOnValue = String(formData.get("endsOn") ?? "");
  const planId = String(formData.get("planId") ?? "");
  const adminUserId = String(formData.get("adminUserId") ?? "");
  let createdLeagueId = "";

  try {
    const startsOn = optionalDate(startsOnValue);
    const endsOn = optionalDate(endsOnValue);

    validateLeagueProvisioning({
      leagueName,
      operatorName,
      seasonName,
      startsOn,
      endsOn,
      planId,
      adminUserId
    });

    const client = await getPool().connect();
    let leagueId = "";

    try {
      await client.query("begin");
      await client.query("select pg_advisory_xact_lock(hashtext(lower($1)))", [
        leagueName
      ]);
      await requireAdultUser(client, adminUserId);

      const [duplicateResult, planResult] = await Promise.all([
        client.query(
          "select id from leagues where lower(name) = lower($1) limit 1",
          [leagueName]
        ),
        client.query<{ id: string }>(
          "select id from plans where id = $1 and status = 'active' limit 1",
          [planId]
        )
      ]);

      if (duplicateResult.rows[0]) {
        throw new Error("A league with that name already exists.");
      }

      if (!planResult.rows[0]) {
        throw new Error("The selected plan is unavailable.");
      }

      const organizationId = `org_${randomUUID()}`;
      leagueId = `l_${randomUUID().replace(/-/g, "_")}`;
      createdLeagueId = leagueId;
      const seasonId = `s_${randomUUID()}`;
      const slug = await pickFreeLeagueSlug(client, leagueName);

      await client.query(
        `
        insert into organizations (id, name, type)
        values ($1, $2, 'league_operator')
        `,
        [organizationId, operatorName]
      );
      await client.query(
        `
        insert into leagues (id, organization_id, name, slug, rules)
        values ($1, $2, $3, $4, '{}'::jsonb)
        `,
        [leagueId, organizationId, leagueName, slug]
      );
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
        values ($1, $2, $3, $4, $5, $6, 'open')
        `,
        [seasonId, organizationId, leagueId, seasonName, startsOn, endsOn]
      );
      await client.query(
        `
        insert into account_subscriptions (
          organization_id,
          plan_id,
          subscription_status,
          updated_at
        )
        values ($1, $2, $3, now())
        `,
        [organizationId, planId, planId === "beta" ? "beta" : "inactive"]
      );
      await client.query(
        `
        insert into memberships (user_id, scope_type, scope_id, role)
        values ($1, 'league', $2, 'league_admin')
        `,
        [adminUserId, leagueId]
      );
      await recordAudit(client, {
        actorId: currentUser.id,
        targetUserId: adminUserId,
        actionType: "league_created",
        scopeType: "league",
        scopeId: leagueId,
        role: "league_admin"
      });
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "League could not be created."
    };
  }

  revalidatePath("/platform-admin");
  revalidatePath("/login");
  redirect(`/leagues/${createdLeagueId}/admin?created=1`);
}

export async function grantPlatformRole(formData: FormData) {
  const currentUser = await getCurrentUser("platform-admin");
  const targetUserId = String(formData.get("targetUserId") ?? "");
  const client = await getPool().connect();

  try {
    await client.query("begin");
    await requireAdultUser(client, targetUserId);
    const result = await client.query(
      `
      insert into platform_roles (user_id, role, granted_by_user_id)
      values ($1, 'platform_super_admin', $2)
      on conflict (user_id, role) do nothing
      returning user_id
      `,
      [targetUserId, currentUser.id]
    );

    if (result.rowCount) {
      await recordAudit(client, {
        actorId: currentUser.id,
        targetUserId,
        actionType: "platform_role_granted",
        role: "platform_super_admin"
      });
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  finish("platform-role-granted");
}

export async function revokePlatformRole(formData: FormData) {
  const currentUser = await getCurrentUser("platform-admin");
  const targetUserId = String(formData.get("targetUserId") ?? "");
  const client = await getPool().connect();

  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext('platform_super_admin'))");
    const countResult = await client.query<{ count: string }>(
      `
      select count(*)::text as count
      from platform_roles
      where role = 'platform_super_admin'
      `
    );

    if (Number(countResult.rows[0]?.count ?? 0) <= 1) {
      throw new Error("The final platform super-admin cannot be removed.");
    }

    const protectedResult = await client.query<{ is_protected: boolean }>(
      `select is_protected from users where id = $1`,
      [targetUserId]
    );
    if (protectedResult.rows[0]?.is_protected) {
      throw new Error(
        "This is a protected emergency account; its super-admin role cannot be revoked."
      );
    }

    const result = await client.query(
      `
      delete from platform_roles
      where user_id = $1
        and role = 'platform_super_admin'
      returning user_id
      `,
      [targetUserId]
    );

    if (result.rowCount) {
      await client.query("delete from break_glass_sessions where user_id = $1", [
        targetUserId
      ]);
      await recordAudit(client, {
        actorId: currentUser.id,
        targetUserId,
        actionType: "platform_role_revoked",
        role: "platform_super_admin"
      });
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  finish("platform-role-revoked");
}

export async function grantMembership(formData: FormData) {
  const currentUser = await getCurrentUser("platform-admin");
  const targetUserId = String(formData.get("targetUserId") ?? "");
  const assignment = String(formData.get("assignment") ?? "");
  const [role, scopeType, scopeId] = assignment.split(":", 3) as [
    MembershipRole,
    ScopeType,
    string
  ];

  if (!roleScopes[role] || roleScopes[role] !== scopeType || !scopeId) {
    throw new Error("The selected role does not match the selected scope.");
  }

  const client = await getPool().connect();

  try {
    await client.query("begin");
    await requireAdultUser(client, targetUserId);
    await requireScope(client, scopeType, scopeId);
    const result = await client.query(
      `
      insert into memberships (user_id, scope_type, scope_id, role)
      values ($1, $2, $3, $4)
      on conflict (user_id, scope_type, scope_id, role) do nothing
      returning id
      `,
      [targetUserId, scopeType, scopeId, role]
    );

    if (result.rowCount) {
      await recordAudit(client, {
        actorId: currentUser.id,
        targetUserId,
        actionType: "membership_granted",
        scopeType,
        scopeId,
        role
      });
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  finish("membership-granted");
}

export async function revokeMembership(formData: FormData) {
  const currentUser = await getCurrentUser("platform-admin");
  const membershipId = Number(formData.get("membershipId"));
  const client = await getPool().connect();

  if (!Number.isInteger(membershipId) || membershipId <= 0) {
    throw new Error("Membership is invalid.");
  }

  try {
    await client.query("begin");
    const result = await client.query<{
      user_id: string;
      scope_type: ScopeType;
      scope_id: string;
      role: MembershipRole;
    }>(
      `
      delete from memberships
      where id = $1
      returning user_id, scope_type, scope_id, role
      `,
      [membershipId]
    );
    const membership = result.rows[0];

    if (membership) {
      await recordAudit(client, {
        actorId: currentUser.id,
        targetUserId: membership.user_id,
        actionType: "membership_revoked",
        scopeType: membership.scope_type,
        scopeId: membership.scope_id,
        role: membership.role
      });
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  finish("membership-revoked");
}

export type UserCleanupState = {
  status: "idle" | "success" | "error";
  message: string;
};

const COACH_ROLES = ["team_head_coach", "team_assistant_coach"];

export async function detachUserCoaching(
  _previousState: UserCleanupState,
  formData: FormData
): Promise<UserCleanupState> {
  const currentUser = await getCurrentUser("platform-admin");

  try {
    const targetUserId = String(formData.get("targetUserId") ?? "");
    if (!targetUserId) {
      throw new Error("Target user is required.");
    }

    const client = await getPool().connect();
    let removed = 0;

    try {
      await client.query("begin");
      const result = await client.query<{ scope_id: string; role: string }>(
        `
        delete from memberships
        where user_id = $1
          and scope_type = 'team'
          and role = any($2)
        returning scope_id, role
        `,
        [targetUserId, COACH_ROLES]
      );
      removed = result.rowCount ?? 0;
      for (const row of result.rows) {
        await recordAudit(client, {
          actorId: currentUser.id,
          targetUserId,
          actionType: "membership_revoked",
          scopeType: "team",
          scopeId: row.scope_id,
          role: row.role
        });
      }
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidatePath("/platform-admin");
    return {
      status: "success",
      message: removed
        ? `Removed ${removed} coaching assignment${removed === 1 ? "" : "s"}.`
        : "No coaching assignments to remove."
    };
  } catch (error) {
    return cleanupError(error, "Coaching assignments could not be removed.");
  }
}

export async function detachUserParentGuardian(
  _previousState: UserCleanupState,
  formData: FormData
): Promise<UserCleanupState> {
  const currentUser = await getCurrentUser("platform-admin");

  try {
    const targetUserId = String(formData.get("targetUserId") ?? "");
    if (!targetUserId) {
      throw new Error("Target user is required.");
    }

    const client = await getPool().connect();
    let guardianships = 0;
    let detachedPlayers = 0;
    let parentMemberships = 0;

    try {
      await client.query("begin");
      const guardianResult = await client.query(
        `delete from athlete_guardians where guardian_user_id = $1 returning athlete_id`,
        [targetUserId]
      );
      guardianships = guardianResult.rowCount ?? 0;

      const playerResult = await client.query(
        `update players set guardian_user_id = null where guardian_user_id = $1`,
        [targetUserId]
      );
      detachedPlayers = playerResult.rowCount ?? 0;

      const membershipResult = await client.query<{ scope_id: string }>(
        `
        delete from memberships
        where user_id = $1
          and scope_type = 'team'
          and role = 'parent'
        returning scope_id
        `,
        [targetUserId]
      );
      parentMemberships = membershipResult.rowCount ?? 0;
      for (const row of membershipResult.rows) {
        await recordAudit(client, {
          actorId: currentUser.id,
          targetUserId,
          actionType: "membership_revoked",
          scopeType: "team",
          scopeId: row.scope_id,
          role: "parent"
        });
      }
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidatePath("/platform-admin");
    return {
      status: "success",
      message:
        guardianships || parentMemberships || detachedPlayers
          ? `Detached ${guardianships} guardian link${guardianships === 1 ? "" : "s"}, cleared ${detachedPlayers} player guardian pointer${detachedPlayers === 1 ? "" : "s"}, and removed ${parentMemberships} parent membership${parentMemberships === 1 ? "" : "s"}.`
          : "No parent or guardian relationships to remove."
    };
  } catch (error) {
    return cleanupError(error, "Parent/guardian relationships could not be removed.");
  }
}

export async function deleteUserAccount(
  _previousState: UserCleanupState,
  formData: FormData
): Promise<UserCleanupState> {
  const currentUser = await getCurrentUser("platform-admin");

  try {
    const targetUserId = String(formData.get("targetUserId") ?? "");
    const confirmEmail = String(formData.get("confirmEmail") ?? "").trim();
    if (!targetUserId) {
      throw new Error("Target user is required.");
    }
    if (targetUserId === currentUser.id) {
      throw new Error("You cannot delete the account you are signed in with.");
    }

    const client = await getPool().connect();
    let deletedName = "";

    try {
      await client.query("begin");
      const userResult = await client.query<{
        name: string;
        email: string;
        is_protected: boolean;
      }>(
        `select name, email, is_protected from users where id = $1 for update`,
        [targetUserId]
      );
      const user = userResult.rows[0];
      if (!user) {
        throw new Error("That account no longer exists.");
      }
      if (user.is_protected) {
        throw new Error("This is a protected system account and cannot be deleted.");
      }
      deletedName = user.name;

      if (confirmEmail.toLowerCase() !== user.email.toLowerCase()) {
        throw new Error("Type the account's exact email to confirm deletion.");
      }

      const superAdmin = await client.query(
        `select 1 from platform_roles where user_id = $1 and role = 'platform_super_admin'`,
        [targetUserId]
      );
      if (superAdmin.rows[0]) {
        throw new Error("Revoke platform super-admin before deleting this account.");
      }

      const blockers = await collectDeletionBlockers(client, targetUserId);
      if (blockers.length) {
        throw new Error(`Resolve these first: ${blockers.join("; ")}.`);
      }

      const summaryResult = await client.query<{
        memberships: string;
        identities: string;
      }>(
        `
        select
          (select count(*) from memberships where user_id = $1)::text as memberships,
          (select count(*) from external_identities where user_id = $1)::text as identities
        `,
        [targetUserId]
      );
      const summary = summaryResult.rows[0];

      await client.query(
        `
        insert into deleted_users (id, name, email, deleted_by_user_id, summary)
        values ($1, $2, $3, $4, $5)
        on conflict (id) do nothing
        `,
        [
          targetUserId,
          user.name,
          user.email,
          currentUser.id,
          JSON.stringify({
            memberships_removed: Number(summary?.memberships ?? 0),
            identities_removed: Number(summary?.identities ?? 0)
          })
        ]
      );

      await client.query(`delete from users where id = $1`, [targetUserId]);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidatePath("/platform-admin");
    return { status: "success", message: `Deleted ${deletedName}. Audit history was preserved.` };
  } catch (error) {
    return cleanupError(error, "Account could not be deleted.");
  }
}

async function collectDeletionBlockers(client: PoolClient, userId: string) {
  const result = await client.query<{
    guardianships: string;
    stat_imports: string;
    stat_corrections: string;
    announcements: string;
    data_requests: string;
  }>(
    `
    select
      (select count(*) from athlete_guardians where guardian_user_id = $1)::text as guardianships,
      (select count(*) from stat_import_batches where created_by_user_id = $1)::text as stat_imports,
      (select count(*) from stat_correction_requests where requested_by_user_id = $1)::text as stat_corrections,
      (select count(*) from announcements where author_user_id = $1)::text as announcements,
      (select count(*) from parent_data_requests where requested_by_user_id = $1)::text as data_requests
    `,
    [userId]
  );
  const row = result.rows[0];
  const blockers: string[] = [];
  const note = (count: string | undefined, label: string) => {
    const n = Number(count ?? 0);
    if (n > 0) {
      blockers.push(`${n} ${label}`);
    }
  };
  note(row?.guardianships, "guardian relationship(s) — detach first");
  note(row?.stat_imports, "stat import batch(es)");
  note(row?.stat_corrections, "stat correction request(s)");
  note(row?.announcements, "authored announcement(s)");
  note(row?.data_requests, "parent data request(s)");
  return blockers;
}

function cleanupError(error: unknown, fallback: string): UserCleanupState {
  return {
    status: "error",
    message: error instanceof Error ? error.message : fallback
  };
}

async function requireAdultUser(client: PoolClient, userId: string) {
  const result = await client.query(
    "select id from users where id = $1 and not is_minor limit 1",
    [userId]
  );

  if (!result.rows[0]) {
    throw new Error("The selected adult account is unavailable.");
  }
}

async function requireScope(client: PoolClient, scopeType: ScopeType, scopeId: string) {
  const table = {
    organization: "organizations",
    league: "leagues",
    team: "teams",
    game: "games"
  }[scopeType];
  const result = await client.query(`select id from ${table} where id = $1 limit 1`, [
    scopeId
  ]);

  if (!result.rows[0]) {
    throw new Error("The selected scope is unavailable.");
  }
}

async function recordAudit(
  client: PoolClient,
  event: {
    actorId: string;
    targetUserId: string;
    actionType:
      | "platform_role_granted"
      | "platform_role_revoked"
      | "league_created"
      | "membership_granted"
      | "membership_revoked";
    scopeType?: ScopeType;
    scopeId?: string;
    role: string;
  }
) {
  await client.query(
    `
    insert into platform_admin_audit_events (
      changed_by_user_id,
      target_user_id,
      action_type,
      scope_type,
      scope_id,
      role
    )
    values ($1, $2, $3, $4, $5, $6)
    `,
    [
      event.actorId,
      event.targetUserId,
      event.actionType,
      event.scopeType ?? null,
      event.scopeId ?? null,
      event.role
    ]
  );
}

function validateLeagueProvisioning({
  leagueName,
  operatorName,
  seasonName,
  startsOn,
  endsOn,
  planId,
  adminUserId
}: {
  leagueName: string;
  operatorName: string;
  seasonName: string;
  startsOn: string | null;
  endsOn: string | null;
  planId: string;
  adminUserId: string;
}) {
  if (!leagueName || !operatorName || !seasonName || !planId || !adminUserId) {
    throw new Error("League, operator, season, plan, and initial administrator are required.");
  }

  if (leagueName.length > 100 || operatorName.length > 120 || seasonName.length > 100) {
    throw new Error("League setup names are too long.");
  }

  if (startsOn && endsOn && startsOn > endsOn) {
    throw new Error("The season end date must be on or after its start date.");
  }
}

function optionalDate(value: string) {
  if (!value) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
    throw new Error("Enter valid season dates.");
  }

  return value;
}

function finish(status: string): never {
  revalidatePath("/platform-admin");
  revalidatePath("/login");
  redirect(`/platform-admin?status=${status}`);
}

export type PlanChangeState = {
  status: "idle" | "success" | "error";
  message: string;
};

// Platform-admin plan change for an operator organization (via its league).
// Semantics per docs/entitlement_capacity_plan.md §2.1: moving TO beta comps
// the org (exempt); moving OFF beta drops it to 'inactive' unless it already
// holds a paid 'active' subscription, so it graduates through the standard
// renew flow once entitlement gating ships.
export async function changeLeaguePlan(
  _previous: PlanChangeState,
  formData: FormData
): Promise<PlanChangeState> {
  const currentUser = await getCurrentUser("platform-admin");
  const leagueId = String(formData.get("leagueId") ?? "").trim();
  const planId = String(formData.get("planId") ?? "").trim();

  if (!leagueId || !planId) {
    return { status: "error", message: "Choose a plan first." };
  }

  const client = await getPool().connect();
  try {
    await client.query("begin");
    const leagueResult = await client.query<{ organization_id: string; name: string }>(
      "select organization_id, name from leagues where id = $1",
      [leagueId]
    );
    const league = leagueResult.rows[0];
    if (!league) {
      throw new Error("That league could not be found.");
    }
    const planResult = await client.query<{ id: string }>(
      "select id from plans where id = $1 and status = 'active'",
      [planId]
    );
    if (!planResult.rows[0]) {
      throw new Error("The selected plan is unavailable.");
    }

    const currentResult = await client.query<{
      plan_id: string | null;
      subscription_status: string | null;
    }>(
      "select plan_id, subscription_status from account_subscriptions where organization_id = $1",
      [league.organization_id]
    );
    const current = currentResult.rows[0] ?? null;
    const nextStatus =
      planId === "beta"
        ? "beta"
        : current?.subscription_status === "active"
          ? "active"
          : "inactive";

    await client.query(
      `
      insert into account_subscriptions (organization_id, plan_id, subscription_status, updated_at)
      values ($1, $2, $3, now())
      on conflict (organization_id) do update set
        plan_id = excluded.plan_id,
        subscription_status = excluded.subscription_status,
        updated_at = now()
      `,
      [league.organization_id, planId, nextStatus]
    );
    await client.query(
      `
      insert into commercial_audit_events (
        organization_id, changed_by_user_id, action_type, previous_values, new_values
      )
      values ($1, $2, 'plan_changed', $3::jsonb, $4::jsonb)
      `,
      [
        league.organization_id,
        currentUser.id,
        JSON.stringify({
          plan_id: current?.plan_id ?? null,
          subscription_status: current?.subscription_status ?? null
        }),
        JSON.stringify({ plan_id: planId, subscription_status: nextStatus })
      ]
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    return {
      status: "error",
      message: error instanceof Error ? error.message : "The plan could not be changed."
    };
  } finally {
    client.release();
  }

  revalidatePath("/platform-admin");
  return { status: "success", message: "Plan updated." };
}
