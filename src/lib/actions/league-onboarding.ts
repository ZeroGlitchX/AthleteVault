"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { getPool, query } from "@/lib/db";
import { buildParentClaimEmail, getAppBaseUrl, sendEmail } from "@/lib/email";
import { userCanManageLeague } from "@/lib/dashboard";
import { hashParentInviteToken } from "@/lib/parent-invites";

type PlayerGuardianScopeRow = {
  id: string;
  name: string;
  athlete_id: string;
  guardian_user_id: string | null;
  guardian_consent_at: string | null;
  guardian_name: string | null;
  guardian_email: string | null;
};

type LeagueParentInviteScopeRow = PlayerGuardianScopeRow & {
  guardian_is_team_parent: boolean;
  parent_invite_status: "queued" | "sent" | "accepted" | "revoked" | null;
};

type GuardianCandidateRow = {
  id: string;
  name: string;
  email: string;
};

type GuardianContactRow = GuardianCandidateRow & {
  phone: string | null;
  is_minor: boolean;
};

const consentMethods = new Set([
  "signed_paper_form",
  "online_registration_agreement",
  "email_confirmation",
  "in_person_verification"
]);

export async function createLeagueRosterGuardianContact(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const leagueId = String(formData.get("leagueId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");
  const guardianName = String(formData.get("guardianName") ?? "").trim();
  const guardianEmail = String(formData.get("guardianEmail") ?? "")
    .trim()
    .toLowerCase();
  const guardianPhone = String(formData.get("guardianPhone") ?? "").trim() || null;
  const relationshipLabel =
    String(formData.get("relationshipLabel") ?? "").trim() || null;

  if (!leagueId || !teamId || !playerId) {
    throw new Error("Choose a player before creating a guardian contact.");
  }

  if (!guardianName || !guardianEmail) {
    throw new Error("Guardian name and email are required.");
  }

  if (guardianName.length > 120) {
    throw new Error("Guardian name must be 120 characters or fewer.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail)) {
    throw new Error("Enter a valid guardian email address.");
  }

  if (guardianPhone && guardianPhone.length > 40) {
    throw new Error("Guardian phone must be 40 characters or fewer.");
  }

  if (relationshipLabel && relationshipLabel.length > 80) {
    throw new Error("Relationship label must be 80 characters or fewer.");
  }

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("You do not have permission to manage this league.");
  }

  const playerResult = await query<PlayerGuardianScopeRow>(
    `
    select
      player.id,
      player.name,
      player.athlete_id,
      player.guardian_user_id,
      player.guardian_consent_at::text,
      guardian.name as guardian_name,
      guardian.email as guardian_email
    from players player
    join teams team on team.id = player.team_id
    left join users guardian on guardian.id = player.guardian_user_id
    where player.id = $1
      and player.team_id = $2
      and team.league_id = $3
      and team.status <> 'archived'
    limit 1
    `,
    [playerId, teamId, leagueId]
  );
  const player = playerResult.rows[0];

  if (!player) {
    throw new Error("Player is not available in this league roster.");
  }

  const client = await getPool().connect();
  let guardian: GuardianContactRow | null = null;

  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [
      `guardian-contact:${guardianEmail}`
    ]);

    const existingGuardianResult = await client.query<GuardianContactRow>(
      `
      select id, name, email, phone, is_minor
      from users
      where lower(email) = $1
      limit 1
      `,
      [guardianEmail]
    );
    guardian = existingGuardianResult.rows[0] ?? null;

    if (guardian?.is_minor) {
      throw new Error("Guardian email belongs to a minor account.");
    }

    if (guardian) {
      const updatedGuardianResult = await client.query<GuardianContactRow>(
        `
        update users
        set phone = coalesce(phone, $2)
        where id = $1
        returning id, name, email, phone, is_minor
        `,
        [guardian.id, guardianPhone]
      );
      guardian = updatedGuardianResult.rows[0] ?? guardian;
    } else {
      const createdGuardianResult = await client.query<GuardianContactRow>(
        `
        insert into users (id, name, email, phone, is_minor)
        values ($1, $2, $3, $4, false)
        returning id, name, email, phone, is_minor
        `,
        [`u_${randomUUID()}`, guardianName, guardianEmail, guardianPhone]
      );
      guardian = createdGuardianResult.rows[0] ?? null;
    }

    if (!guardian) {
      throw new Error("Guardian contact could not be created.");
    }

    const guardianChanged = player.guardian_user_id !== guardian.id;
    const nextConsentAt = guardianChanged ? null : player.guardian_consent_at;

    await client.query(
      `
      update players
      set
        guardian_user_id = $4,
        guardian_consent_at = $5
      where id = $1
        and team_id = $2
        and athlete_id = $3
      `,
      [playerId, teamId, player.athlete_id, guardian.id, nextConsentAt]
    );
    await client.query(
      `
      update athlete_guardians
      set is_primary = false
      where athlete_id = $1
        and guardian_user_id <> $2
      `,
      [player.athlete_id, guardian.id]
    );
    await client.query(
      `
      insert into athlete_guardians (
        athlete_id,
        guardian_user_id,
        relationship_label,
        is_primary
      )
      values ($1, $2, $3, true)
      on conflict (athlete_id, guardian_user_id) do update set
        relationship_label = excluded.relationship_label,
        is_primary = excluded.is_primary
      `,
      [player.athlete_id, guardian.id, relationshipLabel]
    );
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
      values ($1, $2, $3, 'updated', $4::jsonb, $5::jsonb)
      `,
      [
        leagueId,
        teamId,
        currentUser.id,
        JSON.stringify({
          workflow: "roster_readiness_guardian_contact",
          playerId,
          playerName: player.name,
          athleteId: player.athlete_id,
          guardianUserId: player.guardian_user_id,
          guardianName: player.guardian_name,
          guardianEmail: player.guardian_email,
          guardianConsentAt: player.guardian_consent_at
        }),
        JSON.stringify({
          workflow: "roster_readiness_guardian_contact",
          playerId,
          playerName: player.name,
          athleteId: player.athlete_id,
          guardianUserId: guardian.id,
          guardianName: guardian.name,
          guardianEmail: guardian.email,
          guardianPhone: guardian.phone,
          relationshipLabel,
          guardianConsentAt: nextConsentAt,
          existingUserMatched: Boolean(existingGuardianResult.rows[0]),
          consentCleared: guardianChanged && Boolean(player.guardian_consent_at)
        })
      ]
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidateLeagueOnboardingPaths(leagueId, teamId, playerId);
  redirect(
    `/leagues/${leagueId}/admin/privacy/roster-readiness/${teamId}/players/${playerId}?guardianContactCreated=1&step=consent`
  );
}

export async function linkLeagueRosterGuardian(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const leagueId = String(formData.get("leagueId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");
  const guardianUserId = String(formData.get("guardianUserId") ?? "");
  const relationshipLabel =
    String(formData.get("relationshipLabel") ?? "").trim() || null;

  if (!leagueId || !teamId || !playerId || !guardianUserId) {
    throw new Error("Choose a player and guardian before saving.");
  }

  if (relationshipLabel && relationshipLabel.length > 80) {
    throw new Error("Relationship label must be 80 characters or fewer.");
  }

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("You do not have permission to manage this league.");
  }

  const [playerResult, guardianResult] = await Promise.all([
    query<PlayerGuardianScopeRow>(
      `
      select
        player.id,
        player.name,
        player.athlete_id,
        player.guardian_user_id,
        player.guardian_consent_at::text,
        guardian.name as guardian_name,
        guardian.email as guardian_email
      from players player
      join teams team on team.id = player.team_id
      left join users guardian on guardian.id = player.guardian_user_id
      where player.id = $1
        and player.team_id = $2
        and team.league_id = $3
        and team.status <> 'archived'
      limit 1
      `,
      [playerId, teamId, leagueId]
    ),
    query<GuardianCandidateRow>(
      `
      select u.id, u.name, u.email
      from users u
      where u.id = $1
        and not u.is_minor
        and (
          exists (
            select 1
            from memberships rel
            left join teams team_scope on team_scope.id = $2
            where rel.user_id = u.id
              and (
                (rel.scope_type = 'team' and rel.scope_id = $2)
                or (rel.scope_type = 'organization' and rel.scope_id = team_scope.organization_id)
                or (rel.scope_type = 'league' and rel.scope_id = team_scope.league_id)
                or (rel.scope_type = 'game' and rel.scope_id in (
                      select game.id from games game where game.team_id = $2))
                or (rel.scope_type = 'player' and rel.scope_id in (
                      select roster_player.id from players roster_player where roster_player.team_id = $2))
              )
          )
          or exists (
            select 1
            from players linked_player
            where linked_player.id = $3
              and linked_player.team_id = $2
              and linked_player.guardian_user_id = u.id
          )
        )
      limit 1
      `,
      [guardianUserId, teamId, playerId]
    )
  ]);
  const player = playerResult.rows[0];
  const guardian = guardianResult.rows[0];

  if (!player) {
    throw new Error("Player is not available in this league roster.");
  }

  if (!guardian) {
    throw new Error("Selected guardian is not available for this team context.");
  }

  const guardianChanged = player.guardian_user_id !== guardianUserId;
  const nextConsentAt = guardianChanged ? null : player.guardian_consent_at;
  const client = await getPool().connect();

  try {
    await client.query("begin");
    await client.query(
      `
      update players
      set
        guardian_user_id = $4,
        guardian_consent_at = $5
      where id = $1
        and team_id = $2
        and athlete_id = $3
      `,
      [playerId, teamId, player.athlete_id, guardianUserId, nextConsentAt]
    );
    await client.query(
      `
      update athlete_guardians
      set is_primary = false
      where athlete_id = $1
        and guardian_user_id <> $2
      `,
      [player.athlete_id, guardianUserId]
    );
    await client.query(
      `
      insert into athlete_guardians (
        athlete_id,
        guardian_user_id,
        relationship_label,
        is_primary
      )
      values ($1, $2, $3, true)
      on conflict (athlete_id, guardian_user_id) do update set
        relationship_label = excluded.relationship_label,
        is_primary = excluded.is_primary
      `,
      [player.athlete_id, guardianUserId, relationshipLabel]
    );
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
      values ($1, $2, $3, 'updated', $4::jsonb, $5::jsonb)
      `,
      [
        leagueId,
        teamId,
        currentUser.id,
        JSON.stringify({
          workflow: "roster_readiness_guardian_linkage",
          playerId,
          playerName: player.name,
          athleteId: player.athlete_id,
          guardianUserId: player.guardian_user_id,
          guardianName: player.guardian_name,
          guardianEmail: player.guardian_email,
          guardianConsentAt: player.guardian_consent_at
        }),
        JSON.stringify({
          workflow: "roster_readiness_guardian_linkage",
          playerId,
          playerName: player.name,
          athleteId: player.athlete_id,
          guardianUserId,
          guardianName: guardian.name,
          guardianEmail: guardian.email,
          relationshipLabel,
          guardianConsentAt: nextConsentAt,
          consentCleared: guardianChanged && Boolean(player.guardian_consent_at)
        })
      ]
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidatePath(`/leagues/${leagueId}/admin/privacy`);
  revalidatePath(`/leagues/${leagueId}/admin/privacy/roster-readiness/${teamId}`);
  revalidatePath(
    `/leagues/${leagueId}/admin/privacy/roster-readiness/${teamId}/players/${playerId}`
  );
  redirect(
    `/leagues/${leagueId}/admin/privacy/roster-readiness/${teamId}/players/${playerId}?guardianLinked=1&step=consent`
  );
}

export async function recordLeagueRosterGuardianConsent(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const leagueId = String(formData.get("leagueId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");
  const consentMethod = String(formData.get("consentMethod") ?? "");
  const sourceNote = String(formData.get("sourceNote") ?? "").trim() || null;

  if (!leagueId || !teamId || !playerId || !consentMethod) {
    throw new Error("Choose a player and consent method before saving.");
  }

  if (!consentMethods.has(consentMethod)) {
    throw new Error("Choose a supported consent method.");
  }

  if (sourceNote && sourceNote.length > 240) {
    throw new Error("Consent source note must be 240 characters or fewer.");
  }

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("You do not have permission to manage this league.");
  }

  const playerResult = await query<PlayerGuardianScopeRow>(
    `
    select
      player.id,
      player.name,
      player.athlete_id,
      player.guardian_user_id,
      player.guardian_consent_at::text,
      guardian.name as guardian_name,
      guardian.email as guardian_email
    from players player
    join teams team on team.id = player.team_id
    left join users guardian on guardian.id = player.guardian_user_id and not guardian.is_minor
    where player.id = $1
      and player.team_id = $2
      and team.league_id = $3
      and team.status <> 'archived'
    limit 1
    `,
    [playerId, teamId, leagueId]
  );
  const player = playerResult.rows[0];

  if (!player) {
    throw new Error("Player is not available in this league roster.");
  }

  if (!player.guardian_user_id || !player.guardian_email) {
    throw new Error("Link a verified guardian before recording consent.");
  }

  if (player.guardian_consent_at) {
    throw new Error("Guardian consent has already been recorded for this player.");
  }

  const consentAt = new Date().toISOString();
  const client = await getPool().connect();

  try {
    await client.query("begin");
    await client.query(
      `
      update players
      set guardian_consent_at = $4
      where id = $1
        and team_id = $2
        and guardian_user_id = $3
        and guardian_consent_at is null
      `,
      [playerId, teamId, player.guardian_user_id, consentAt]
    );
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
      values ($1, $2, $3, 'updated', $4::jsonb, $5::jsonb)
      `,
      [
        leagueId,
        teamId,
        currentUser.id,
        JSON.stringify({
          workflow: "roster_readiness_guardian_consent",
          playerId,
          playerName: player.name,
          athleteId: player.athlete_id,
          guardianUserId: player.guardian_user_id,
          guardianName: player.guardian_name,
          guardianEmail: player.guardian_email,
          guardianConsentAt: player.guardian_consent_at
        }),
        JSON.stringify({
          workflow: "roster_readiness_guardian_consent",
          playerId,
          playerName: player.name,
          athleteId: player.athlete_id,
          guardianUserId: player.guardian_user_id,
          guardianName: player.guardian_name,
          guardianEmail: player.guardian_email,
          guardianConsentAt: consentAt,
          consentMethod,
          sourceNote
        })
      ]
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidatePath(`/leagues/${leagueId}/admin/privacy`);
  revalidatePath(`/leagues/${leagueId}/admin/privacy/roster-readiness/${teamId}`);
  revalidatePath(
    `/leagues/${leagueId}/admin/privacy/roster-readiness/${teamId}/players/${playerId}`
  );
  redirect(
    `/leagues/${leagueId}/admin/privacy/roster-readiness/${teamId}/players/${playerId}?consentRecorded=1&step=invite`
  );
}

export async function queueLeagueRosterParentInvite(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const leagueId = String(formData.get("leagueId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const playerId = String(formData.get("playerId") ?? "");

  if (!leagueId || !teamId || !playerId) {
    throw new Error("Choose a player before queueing parent access.");
  }

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("You do not have permission to manage this league.");
  }

  const player = await getLeagueParentInviteState(leagueId, teamId, playerId);

  if (!player) {
    throw new Error("Player is not available in this league roster.");
  }

  if (!player.guardian_user_id || !player.guardian_email) {
    throw new Error("Link a guardian with an email before queueing parent access.");
  }

  if (!player.guardian_consent_at) {
    throw new Error("Record guardian consent before queueing parent access.");
  }

  if (player.guardian_is_team_parent || player.parent_invite_status === "accepted") {
    throw new Error("This guardian already has parent access for the team.");
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashParentInviteToken(token);
  const revealId = `pir_${randomUUID()}`;
  const inviteIdSeed = `pi_${randomUUID()}`;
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
        inviteIdSeed,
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
      values ($1, $2, $3, 'updated', $4::jsonb, $5::jsonb)
      `,
      [
        leagueId,
        teamId,
        currentUser.id,
        JSON.stringify({
          workflow: "roster_readiness_parent_invite",
          playerId,
          playerName: player.name,
          athleteId: player.athlete_id,
          guardianUserId: player.guardian_user_id,
          guardianName: player.guardian_name,
          guardianEmail: player.guardian_email,
          parentInviteStatus: player.parent_invite_status
        }),
        JSON.stringify({
          workflow: "roster_readiness_parent_invite",
          playerId,
          playerName: player.name,
          athleteId: player.athlete_id,
          guardianUserId: player.guardian_user_id,
          guardianName: player.guardian_name,
          guardianEmail: player.guardian_email,
          parentInviteStatus: "sent",
          expiresInDays: 7
        })
      ]
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  await sendOnboardingClaimEmailBestEffort(teamId, playerId, player.guardian_email, token);
  revalidateLeagueOnboardingPaths(leagueId, teamId, playerId);
  redirect(
    `/leagues/${leagueId}/admin/privacy/roster-readiness/${teamId}/players/${playerId}?parentInviteQueued=1&parentInviteReveal=${revealId}&step=invite`
  );
}

// Email the claim link alongside the reveal flow. Best-effort: the reveal
// link remains the operator fallback whenever the email can't be delivered.
async function sendOnboardingClaimEmailBestEffort(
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

async function getLeagueParentInviteState(
  leagueId: string,
  teamId: string,
  playerId: string
) {
  const playerResult = await query<LeagueParentInviteScopeRow>(
    `
    select
      player.id,
      player.name,
      player.athlete_id,
      player.guardian_user_id,
      player.guardian_consent_at::text,
      guardian.name as guardian_name,
      guardian.email as guardian_email,
      exists (
        select 1
        from memberships parent_membership
        where parent_membership.user_id = player.guardian_user_id
          and parent_membership.scope_type = 'team'
          and parent_membership.scope_id = player.team_id
          and parent_membership.role = 'parent'
      ) as guardian_is_team_parent,
      parent_invite.status as parent_invite_status
    from players player
    join teams team on team.id = player.team_id
    left join users guardian on guardian.id = player.guardian_user_id and not guardian.is_minor
    left join lateral (
      select invite.status
      from parent_invites invite
      where invite.team_id = player.team_id
        and invite.player_id = player.id
        and invite.status <> 'revoked'
      order by invite.created_at desc
      limit 1
    ) parent_invite on true
    where player.id = $1
      and player.team_id = $2
      and team.league_id = $3
      and team.status <> 'archived'
    limit 1
    `,
    [playerId, teamId, leagueId]
  );

  return playerResult.rows[0] ?? null;
}

function revalidateLeagueOnboardingPaths(
  leagueId: string,
  teamId: string,
  playerId: string
) {
  revalidatePath(`/leagues/${leagueId}/admin/privacy`);
  revalidatePath(`/leagues/${leagueId}/admin/privacy/roster-readiness/${teamId}`);
  revalidatePath(
    `/leagues/${leagueId}/admin/privacy/roster-readiness/${teamId}/players/${playerId}`
  );
  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/roster`);
  revalidatePath(`/teams/${teamId}/roster/${playerId}`);
  revalidatePath(`/teams/${teamId}/roster/${playerId}/edit`);
  revalidatePath("/parent");
}
