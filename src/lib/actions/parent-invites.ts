"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { getPool, query } from "@/lib/db";
import { buildParentClaimEmail, getAppBaseUrl, sendEmail } from "@/lib/email";
import { userCanManageTeamRoster } from "@/lib/dashboard";
import { hashParentInviteToken } from "@/lib/parent-invites";

type PlayerInviteRow = {
  id: string;
  guardian_user_id: string | null;
  guardian_consent_at: string | null;
  guardian_email: string | null;
  guardian_is_team_parent: boolean;
};

type AcceptInviteRow = {
  id: string;
  team_id: string;
  player_id: string;
  guardian_user_id: string | null;
  guardian_email: string;
  status: "queued" | "sent" | "accepted" | "revoked";
  expires_at: string | null;
};

export async function queueParentInvite(formData: FormData) {
  const currentUser = await getCurrentUser("coach");
  const teamId = String(formData.get("teamId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");

  if (!teamId || !playerId) {
    throw new Error("Choose a player before queueing parent access.");
  }

  if (!(await userCanManageTeamRoster(currentUser.id, teamId))) {
    throw new Error("You do not have permission to manage parent access for this roster.");
  }

  const player = await getPlayerInviteState(teamId, playerId);

  if (!player) {
    throw new Error("Player is not available for this team.");
  }

  if (!player.guardian_user_id || !player.guardian_email) {
    throw new Error("Link a guardian with an email before queueing parent access.");
  }

  if (!player.guardian_consent_at) {
    throw new Error("Record guardian consent before queueing parent access.");
  }

  if (player.guardian_is_team_parent) {
    throw new Error("This guardian already has parent access for the team.");
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashParentInviteToken(token);
  const revealId = `pir_${randomUUID()}`;
  const client = await getPool().connect();

  try {
    await client.query("begin");
    const inviteResult = await client.query<{ id: string }>(
      `
      insert into parent_invites (
        id,
        team_id,
        player_id,
        guardian_user_id,
        guardian_email,
        status,
        token_hash,
        expires_at,
        accepted_by_user_id,
        accepted_at,
        created_by_user_id
      )
      values ($1, $2, $3, $4, $5, 'sent', $6, now() + interval '7 days', null, null, $7)
      on conflict (team_id, player_id, guardian_email)
      do update set
        guardian_user_id = excluded.guardian_user_id,
        status = 'sent',
        token_hash = excluded.token_hash,
        expires_at = excluded.expires_at,
        accepted_by_user_id = null,
        accepted_at = null,
        created_by_user_id = excluded.created_by_user_id,
        updated_at = now()
      returning id
      `,
      [
        `pi_${randomUUID()}`,
        teamId,
        playerId,
        player.guardian_user_id,
        player.guardian_email,
        tokenHash,
        currentUser.id
      ]
    );
    const inviteId = inviteResult.rows[0]?.id;

    if (!inviteId) {
      throw new Error("Parent invitation could not be created.");
    }

    await client.query(
      `
      insert into parent_invite_reveals (
        id,
        parent_invite_id,
        team_id,
        player_id,
        cleartext_token,
        created_by_user_id,
        expires_at
      )
      values ($1, $2, $3, $4, $5, $6, now() + interval '10 minutes')
      `,
      [revealId, inviteId, teamId, playerId, token, currentUser.id]
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  await sendParentClaimEmailBestEffort(teamId, playerId, player.guardian_email, token);
  revalidatePlayerAccessPaths(teamId, playerId);
  redirect(`/teams/${teamId}/roster/${playerId}/edit?parentInviteReveal=${revealId}`);
}

// Email the claim link alongside the reveal flow. Best-effort: the reveal
// link remains the operator fallback whenever the email can't be delivered.
async function sendParentClaimEmailBestEffort(
  teamId: string,
  playerId: string,
  guardianEmail: string | null,
  token: string
) {
  if (!guardianEmail) {
    return;
  }

  const names = await query<{ player_name: string; team_name: string }>(
    `select p.name as player_name, t.name as team_name
     from players p join teams t on t.id = p.team_id
     where p.id = $1 and p.team_id = $2`,
    [playerId, teamId]
  );
  const row = names.rows[0];

  if (!row) {
    return;
  }

  const message = buildParentClaimEmail({
    playerName: row.player_name,
    teamName: row.team_name,
    claimUrl: `${getAppBaseUrl()}/parent-invite/${token}`
  });
  await sendEmail({
    to: guardianEmail,
    subject: message.subject,
    html: message.html,
    text: message.text
  });
}

export async function revokeParentInvite(formData: FormData) {
  const currentUser = await getCurrentUser("coach");
  const teamId = String(formData.get("teamId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");

  if (!teamId || !playerId) {
    throw new Error("Choose a player before revoking parent access.");
  }

  if (!(await userCanManageTeamRoster(currentUser.id, teamId))) {
    throw new Error("You do not have permission to manage parent access for this roster.");
  }

  await query(
    `
    update parent_invites
    set
      status = 'revoked',
      updated_at = now()
    where team_id = $1
      and player_id = $2
      and status in ('queued', 'sent')
    `,
    [teamId, playerId]
  );

  revalidatePlayerAccessPaths(teamId, playerId);
  redirect(`/teams/${teamId}/roster/${playerId}/edit`);
}

export async function acceptParentInvite(formData: FormData) {
  const currentUser = await getCurrentUser("spectator");
  const token = String(formData.get("token") ?? "");

  if (!token) {
    throw new Error("Parent invitation token is required.");
  }

  const client = await getPool().connect();
  let acceptedTeamId = "";
  let acceptedPlayerId = "";

  try {
    await client.query("begin");
    const inviteResult = await client.query<AcceptInviteRow>(
      `
      select
        id,
        team_id,
        player_id,
        guardian_user_id,
        guardian_email,
        status,
        expires_at::text
      from parent_invites
      where token_hash = $1
      for update
      `,
      [hashParentInviteToken(token)]
    );
    const invite = inviteResult.rows[0];

    if (!invite) {
      throw new Error("This parent invitation does not exist.");
    }

    if (invite.status === "revoked") {
      throw new Error("This parent invitation was revoked.");
    }

    if (invite.status === "accepted") {
      throw new Error("This parent invitation was already accepted.");
    }

    if (!invite.expires_at || new Date(invite.expires_at).getTime() <= Date.now()) {
      throw new Error("This parent invitation has expired.");
    }

    // The claimer must control the invited email (verified at sign-in). A
    // pre-targeted invite (existing account matched at promotion, or onboarding
    // flow) additionally pins the account id; a new-family invite (guardian_user_id
    // null) is claimed by whoever signs up/in with the invited email.
    if (invite.guardian_email.toLowerCase() !== currentUser.email.toLowerCase()) {
      throw new Error("Sign in with the email address this invitation was sent to.");
    }
    if (invite.guardian_user_id && invite.guardian_user_id !== currentUser.id) {
      throw new Error("Sign in with the guardian account named on this invitation.");
    }

    // Link the guardian + record consent at accept time. Deferred from promotion
    // (AV-021) so an unverified email match never writes a guardian link or
    // consent — identity is verified here by sign-in to the invited email.
    const linkResult = await client.query<{ athlete_id: string; is_minor: boolean }>(
      `
      select p.athlete_id, u.is_minor
      from players p, users u
      where p.id = $1 and p.team_id = $2 and u.id = $3
      `,
      [invite.player_id, invite.team_id, currentUser.id]
    );
    const linkCtx = linkResult.rows[0];

    if (!linkCtx) {
      throw new Error("This invitation's player is no longer available.");
    }
    if (linkCtx.is_minor) {
      throw new Error("Only an adult guardian can accept parent access.");
    }

    await client.query(
      `
      update players
      set guardian_user_id = $2,
          guardian_consent_at = coalesce(guardian_consent_at, now())
      where id = $1
      `,
      [invite.player_id, currentUser.id]
    );
    await client.query(
      `
      update athlete_guardians set is_primary = false
      where athlete_id = $1 and guardian_user_id <> $2
      `,
      [linkCtx.athlete_id, currentUser.id]
    );
    await client.query(
      `
      insert into athlete_guardians (athlete_id, guardian_user_id, relationship_label, is_primary)
      values ($1, $2, 'Parent', true)
      on conflict (athlete_id, guardian_user_id) do update set is_primary = true
      `,
      [linkCtx.athlete_id, currentUser.id]
    );
    await client.query(
      `
      insert into memberships (user_id, scope_type, scope_id, role)
      values ($1, 'team', $2, 'parent')
      on conflict (user_id, scope_type, scope_id, role) do nothing
      `,
      [currentUser.id, invite.team_id]
    );
    await client.query(
      `
      update parent_invites
      set
        status = 'accepted',
        guardian_user_id = $2,
        accepted_by_user_id = $2,
        accepted_at = now(),
        updated_at = now()
      where id = $1
      `,
      [invite.id, currentUser.id]
    );
    await client.query("commit");
    acceptedTeamId = invite.team_id;
    acceptedPlayerId = invite.player_id;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidatePlayerAccessPaths(acceptedTeamId, acceptedPlayerId);
  redirect("/parent?inviteAccepted=1");
}

async function getPlayerInviteState(teamId: string, playerId: string) {
  const playerResult = await query<PlayerInviteRow>(
    `
    select
      p.id,
      p.guardian_user_id,
      p.guardian_consent_at::text,
      u.email as guardian_email,
      exists (
        select 1
        from memberships parent_membership
        where parent_membership.user_id = p.guardian_user_id
          and parent_membership.scope_type = 'team'
          and parent_membership.scope_id = p.team_id
          and parent_membership.role = 'parent'
      ) as guardian_is_team_parent
    from players p
    left join users u on u.id = p.guardian_user_id and not u.is_minor
    where p.id = $1
      and p.team_id = $2
    limit 1
    `,
    [playerId, teamId]
  );

  return playerResult.rows[0] ?? null;
}

function revalidatePlayerAccessPaths(teamId: string, playerId: string) {
  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/roster`);
  revalidatePath(`/teams/${teamId}/roster/${playerId}`);
  revalidatePath(`/teams/${teamId}/roster/${playerId}/edit`);
  revalidatePath("/parent");
}
