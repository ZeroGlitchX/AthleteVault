"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PoolClient } from "pg";
import { getCurrentUser } from "@/lib/current-user";
import { getPool, query } from "@/lib/db";
import { buildStaffInviteEmail, getAppBaseUrl, sendEmail } from "@/lib/email";
import { userCanManageLeague } from "@/lib/dashboard";
import { assertLeagueWritable } from "@/lib/entitlement";
import { hashStaffInviteToken } from "@/lib/staff-invites";

export type LeagueStaffState = {
  status: "idle" | "success" | "error";
  message: string;
  invitePath?: string;
};

type TeamRow = {
  id: string;
  status: string;
};

type ExistingRoleRow = {
  role: StaffRole;
};

type StaffInviteRow = {
  id: string;
  team_id: string;
  status: string;
};

type StaffInviteAcceptanceRow = {
  id: string;
  league_id: string;
  team_id: string;
  invitee_email: string;
  role: StaffRole;
  status: "queued" | "sent" | "accepted" | "revoked";
  expires_at: string;
};

type StaffRole = "team_head_coach" | "team_assistant_coach";

const staffRoles = new Set<StaffRole>([
  "team_head_coach",
  "team_assistant_coach"
]);

export async function assignLeagueTeamStaff(
  _previousState: LeagueStaffState,
  formData: FormData
): Promise<LeagueStaffState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const teamId = String(formData.get("teamId") ?? "");
    const staffUserId = String(formData.get("staffUserId") ?? "");
    const role = String(formData.get("role") ?? "") as StaffRole;

    validateInput(leagueId, teamId, staffUserId, role);

    if (!(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("You do not have permission to manage staff for this league.");
    }

    const client = await getPool().connect();

    try {
      await client.query("begin");
      await requireAssignableTeam(client, leagueId, teamId);
      await requireEligibleStaffUser(client, leagueId, staffUserId);

      const existingResult = await client.query<ExistingRoleRow>(
        `
        select role
        from memberships
        where user_id = $1
          and scope_type = 'team'
          and scope_id = $2
          and role in ('team_head_coach', 'team_assistant_coach')
        for update
        `,
        [staffUserId, teamId]
      );
      const previousRole = existingResult.rows[0]?.role ?? null;

      if (previousRole === role) {
        await client.query("commit");
        return { status: "success", message: "That staff assignment is already active." };
      }

      await client.query(
        `
        delete from memberships
        where user_id = $1
          and scope_type = 'team'
          and scope_id = $2
          and role in ('team_head_coach', 'team_assistant_coach')
        `,
        [staffUserId, teamId]
      );
      await client.query(
        `
        insert into memberships (user_id, scope_type, scope_id, role)
        values ($1, 'team', $2, $3)
        `,
        [staffUserId, teamId, role]
      );
      await recordStaffAudit(client, {
        leagueId,
        teamId,
        staffUserId,
        changedByUserId: currentUser.id,
        actionType: previousRole ? "role_changed" : "assigned",
        previousRole,
        newRole: role
      });
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidateStaffPaths(leagueId, teamId);
    return { status: "success", message: "Team staff assignment saved." };
  } catch (error) {
    return errorState(error, "Team staff could not be assigned.");
  }
}

export async function removeLeagueTeamStaff(
  _previousState: LeagueStaffState,
  formData: FormData
): Promise<LeagueStaffState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const teamId = String(formData.get("teamId") ?? "");
    const staffUserId = String(formData.get("staffUserId") ?? "");

    if (!leagueId || !teamId || !staffUserId) {
      throw new Error("League, team, and staff account are required.");
    }

    if (!(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("You do not have permission to manage staff for this league.");
    }

    const client = await getPool().connect();

    try {
      await client.query("begin");
      await requireLeagueTeam(client, leagueId, teamId);
      const existingResult = await client.query<ExistingRoleRow>(
        `
        select role
        from memberships
        where user_id = $1
          and scope_type = 'team'
          and scope_id = $2
          and role in ('team_head_coach', 'team_assistant_coach')
        for update
        `,
        [staffUserId, teamId]
      );
      const previousRole = existingResult.rows[0]?.role ?? null;

      if (!previousRole) {
        await client.query("commit");
        return { status: "success", message: "That staff assignment is already removed." };
      }

      await client.query(
        `
        delete from memberships
        where user_id = $1
          and scope_type = 'team'
          and scope_id = $2
          and role in ('team_head_coach', 'team_assistant_coach')
        `,
        [staffUserId, teamId]
      );
      await recordStaffAudit(client, {
        leagueId,
        teamId,
        staffUserId,
        changedByUserId: currentUser.id,
        actionType: "removed",
        previousRole,
        newRole: null
      });
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidateStaffPaths(leagueId, teamId);
    return { status: "success", message: "Team staff assignment removed." };
  } catch (error) {
    return errorState(error, "Team staff could not be removed.");
  }
}

export async function queueLeagueTeamStaffInvite(
  _previousState: LeagueStaffState,
  formData: FormData
): Promise<LeagueStaffState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const teamId = String(formData.get("teamId") ?? "");
    const inviteeName = String(formData.get("inviteeName") ?? "").trim() || null;
    const inviteeEmail = String(formData.get("inviteeEmail") ?? "").trim().toLowerCase();
    const role = String(formData.get("role") ?? "") as StaffRole;
    const token = randomBytes(32).toString("base64url");

    validateInviteInput(leagueId, teamId, inviteeEmail, role);

    if (!(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("You do not have permission to invite staff for this league.");
    }
    await assertLeagueWritable(leagueId);

    const client = await getPool().connect();

    try {
      await client.query("begin");
      await requireAssignableTeam(client, leagueId, teamId);
      await client.query(
        `
        update league_staff_invites
        set
          status = 'revoked',
          revoked_by_user_id = $3,
          revoked_at = now(),
          updated_at = now()
        where team_id = $1
          and lower(invitee_email) = $2
          and status in ('queued', 'sent')
        `,
        [teamId, inviteeEmail, currentUser.id]
      );
      await client.query(
        `
        insert into league_staff_invites (
          id,
          league_id,
          team_id,
          invitee_name,
          invitee_email,
          role,
          status,
          token_hash,
          invited_by_user_id,
          expires_at
        )
        values ($1, $2, $3, $4, $5, $6, 'queued', $7, $8, now() + interval '14 days')
        `,
        [
          `lsi_${randomUUID()}`,
          leagueId,
          teamId,
          inviteeName,
          inviteeEmail,
          role,
          hashStaffInviteToken(token),
          currentUser.id
        ]
      );
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    const teamNameResult = await query<{ name: string }>(
      "select name from teams where id = $1",
      [teamId]
    );
    const rendered = buildStaffInviteEmail({
      teamName: teamNameResult.rows[0]?.name ?? "your team",
      roleLabel: role.replace(/_/g, " "),
      inviteUrl: `${getAppBaseUrl()}/staff-invite/${token}`
    });
    const emailResult = await sendEmail({
      to: inviteeEmail,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text
    });

    revalidateStaffPaths(leagueId, teamId);
    return {
      status: "success",
      message: emailResult.ok
        ? `Staff invitation emailed to ${inviteeEmail}. You can also copy the secure link.`
        : "Staff invitation created. Copy the secure link before leaving this page.",
      invitePath: `/staff-invite/${token}`
    };
  } catch (error) {
    return errorState(error, "Staff invitation could not be queued.");
  }
}

export async function acceptLeagueTeamStaffInvite(formData: FormData) {
  const currentUser = await getCurrentUser("spectator");
  const token = String(formData.get("token") ?? "");

  if (!token) {
    throw new Error("Staff invitation token is required.");
  }

  if (currentUser.authMethod !== "clerk") {
    throw new Error(
      "Sign in through Clerk with the invited verified email before accepting this role."
    );
  }

  const client = await getPool().connect();
  let leagueId = "";
  let teamId = "";

  try {
    await client.query("begin");
    const result = await client.query<StaffInviteAcceptanceRow>(
      `
      select
        id,
        league_id,
        team_id,
        invitee_email,
        role,
        status,
        expires_at::text
      from league_staff_invites
      where token_hash = $1
      for update
      `,
      [hashStaffInviteToken(token)]
    );
    const invite = result.rows[0];

    if (!invite) {
      throw new Error("This staff invitation does not exist.");
    }

    if (invite.status === "revoked") {
      throw new Error("This staff invitation was revoked.");
    }

    if (invite.status === "accepted") {
      throw new Error("This staff invitation was already accepted.");
    }

    if (new Date(invite.expires_at).getTime() <= Date.now()) {
      throw new Error("This staff invitation has expired.");
    }

    if (invite.invitee_email.trim().toLowerCase() !== currentUser.email.trim().toLowerCase()) {
      throw new Error("Sign in with the email address named on this invitation.");
    }

    await requireAssignableTeam(client, invite.league_id, invite.team_id);
    const existingResult = await client.query<ExistingRoleRow>(
      `
      select role
      from memberships
      where user_id = $1
        and scope_type = 'team'
        and scope_id = $2
        and role in ('team_head_coach', 'team_assistant_coach')
      for update
      `,
      [currentUser.id, invite.team_id]
    );
    const previousRole = existingResult.rows[0]?.role ?? null;

    if (previousRole !== invite.role) {
      await client.query(
        `
        delete from memberships
        where user_id = $1
          and scope_type = 'team'
          and scope_id = $2
          and role in ('team_head_coach', 'team_assistant_coach')
        `,
        [currentUser.id, invite.team_id]
      );
      await client.query(
        `
        insert into memberships (user_id, scope_type, scope_id, role)
        values ($1, 'team', $2, $3)
        `,
        [currentUser.id, invite.team_id, invite.role]
      );
      await recordStaffAudit(client, {
        leagueId: invite.league_id,
        teamId: invite.team_id,
        staffUserId: currentUser.id,
        changedByUserId: currentUser.id,
        actionType: previousRole ? "role_changed" : "assigned",
        previousRole,
        newRole: invite.role
      });
    }

    await client.query(
      `
      update league_staff_invites
      set
        status = 'accepted',
        accepted_by_user_id = $2,
        accepted_at = now(),
        updated_at = now()
      where id = $1
      `,
      [invite.id, currentUser.id]
    );
    await client.query(
      `
      update league_staff_invites
      set
        status = 'revoked',
        revoked_by_user_id = $3,
        revoked_at = now(),
        updated_at = now()
      where team_id = $1
        and lower(invitee_email) = lower($2)
        and id <> $4
        and status in ('queued', 'sent')
      `,
      [invite.team_id, invite.invitee_email, currentUser.id, invite.id]
    );
    await client.query("commit");
    leagueId = invite.league_id;
    teamId = invite.team_id;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidateStaffPaths(leagueId, teamId);
  redirect(`/teams/${teamId}?staffInviteAccepted=1`);
}

export async function revokeLeagueTeamStaffInvite(
  _previousState: LeagueStaffState,
  formData: FormData
): Promise<LeagueStaffState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const inviteId = String(formData.get("inviteId") ?? "");

    if (!leagueId || !inviteId) {
      throw new Error("League and invitation are required.");
    }

    if (!(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("You do not have permission to revoke staff invitations for this league.");
    }

    const client = await getPool().connect();
    let teamId = "";

    try {
      await client.query("begin");
      const inviteResult = await client.query<StaffInviteRow>(
        `
        select id, team_id, status
        from league_staff_invites
        where id = $1
          and league_id = $2
        for update
        `,
        [inviteId, leagueId]
      );
      const invite = inviteResult.rows[0];

      if (!invite) {
        throw new Error("Staff invitation is not available.");
      }

      teamId = invite.team_id;

      if (invite.status === "revoked") {
        await client.query("commit");
        return { status: "success", message: "Staff invitation is already revoked." };
      }

      if (invite.status === "accepted") {
        throw new Error("Accepted staff invitations cannot be revoked.");
      }

      await client.query(
        `
        update league_staff_invites
        set
          status = 'revoked',
          revoked_by_user_id = $3,
          revoked_at = now(),
          updated_at = now()
        where id = $1
          and league_id = $2
        `,
        [inviteId, leagueId, currentUser.id]
      );
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidateStaffPaths(leagueId, teamId);
    return { status: "success", message: "Staff invitation revoked." };
  } catch (error) {
    return errorState(error, "Staff invitation could not be revoked.");
  }
}

function validateInput(
  leagueId: string,
  teamId: string,
  staffUserId: string,
  role: StaffRole
) {
  if (!leagueId || !teamId || !staffUserId) {
    throw new Error("League, team, and staff account are required.");
  }

  if (!staffRoles.has(role)) {
    throw new Error("Choose a valid team staff role.");
  }
}

function validateInviteInput(
  leagueId: string,
  teamId: string,
  inviteeEmail: string,
  role: StaffRole
) {
  if (!leagueId || !teamId || !inviteeEmail) {
    throw new Error("League, team, and invitee email are required.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteeEmail)) {
    throw new Error("Enter a valid invitee email address.");
  }

  if (!staffRoles.has(role)) {
    throw new Error("Choose a valid team staff role.");
  }
}

async function requireAssignableTeam(client: PoolClient, leagueId: string, teamId: string) {
  const team = await requireLeagueTeam(client, leagueId, teamId);

  if (team.status === "archived") {
    throw new Error("Restore this team before assigning staff.");
  }
}

async function requireLeagueTeam(client: PoolClient, leagueId: string, teamId: string) {
  const result = await client.query<TeamRow>(
    `
    select id, status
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

async function requireEligibleStaffUser(
  client: PoolClient,
  leagueId: string,
  userId: string
) {
  const result = await client.query<{ id: string }>(
    `
    select distinct candidate.id
    from users candidate
    join memberships membership on membership.user_id = candidate.id
    join leagues league on league.id = $1
    where candidate.id = $2
      and not candidate.is_minor
      and (
        (
          membership.scope_type = 'organization'
          and membership.scope_id = league.organization_id
        )
        or (
          membership.scope_type = 'league'
          and membership.scope_id = league.id
        )
        or (
          membership.scope_type = 'team'
          and exists (
            select 1
            from teams membership_team
            where membership_team.id = membership.scope_id
              and membership_team.league_id = league.id
          )
        )
      )
    `,
    [leagueId, userId]
  );

  if (!result.rows[0]) {
    throw new Error("Choose an adult account already connected to this league.");
  }
}

async function recordStaffAudit(
  client: PoolClient,
  event: {
    leagueId: string;
    teamId: string;
    staffUserId: string;
    changedByUserId: string;
    actionType: "assigned" | "role_changed" | "removed";
    previousRole: StaffRole | null;
    newRole: StaffRole | null;
  }
) {
  await client.query(
    `
    insert into league_staff_audit_events (
      league_id,
      team_id,
      staff_user_id,
      changed_by_user_id,
      action_type,
      previous_role,
      new_role
    )
    values ($1, $2, $3, $4, $5, $6, $7)
    `,
    [
      event.leagueId,
      event.teamId,
      event.staffUserId,
      event.changedByUserId,
      event.actionType,
      event.previousRole,
      event.newRole
    ]
  );
}

function revalidateStaffPaths(leagueId: string, teamId: string) {
  revalidatePath(`/leagues/${leagueId}/admin`);
  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/admin`);
}

function errorState(error: unknown, fallback: string): LeagueStaffState {
  return {
    status: "error",
    message: error instanceof Error ? error.message : fallback
  };
}
