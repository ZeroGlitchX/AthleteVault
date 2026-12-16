import { createHash } from "node:crypto";
import { query } from "@/lib/db";

export type ParentInviteAccessData = {
  token: string;
  available: boolean;
  unavailableReason: string | null;
  inviteId: string | null;
  teamId: string | null;
  teamName: string | null;
  playerId: string | null;
  playerName: string | null;
  guardianUserId: string | null;
  guardianName: string | null;
  guardianEmail: string | null;
  expiresAt: string | null;
  acceptedAt: string | null;
};

export type GeneratedParentInviteLink = {
  playerId: string;
  href: string;
};

type ParentInviteRow = {
  id: string;
  team_id: string;
  team_name: string;
  player_id: string;
  player_name: string;
  guardian_user_id: string | null;
  guardian_name: string | null;
  guardian_email: string;
  status: "queued" | "sent" | "accepted" | "revoked";
  expires_at: string | null;
  accepted_at: string | null;
};

type ParentInviteRevealRow = {
  player_id: string;
  cleartext_token: string;
};

export function hashParentInviteToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function consumeParentInviteReveal(
  teamId: string,
  playerId: string,
  revealId: string
): Promise<GeneratedParentInviteLink | null> {
  const revealResult = await query<ParentInviteRevealRow>(
    `
    update parent_invite_reveals
    set consumed_at = now()
    where id = $1
      and team_id = $2
      and player_id = $3
      and consumed_at is null
      and expires_at > now()
      and exists (
        select 1
        from parent_invites parent_invite
        where parent_invite.id = parent_invite_reveals.parent_invite_id
          and parent_invite.status = 'sent'
          and parent_invite.expires_at > now()
      )
    returning player_id, cleartext_token
    `,
    [revealId, teamId, playerId]
  );
  const reveal = revealResult.rows[0];

  if (!reveal) {
    return null;
  }

  return {
    playerId: reveal.player_id,
    href: `/parent-invite/${reveal.cleartext_token}`
  };
}

export async function getParentInviteAccessData(
  token: string
): Promise<ParentInviteAccessData> {
  const inviteResult = await query<ParentInviteRow>(
    `
    select
      parent_invite.id,
      parent_invite.team_id,
      team.name as team_name,
      parent_invite.player_id,
      player.name as player_name,
      parent_invite.guardian_user_id,
      guardian.name as guardian_name,
      parent_invite.guardian_email,
      parent_invite.status,
      parent_invite.expires_at::text,
      parent_invite.accepted_at::text
    from parent_invites parent_invite
    join teams team on team.id = parent_invite.team_id
    join players player
      on player.id = parent_invite.player_id
     and player.team_id = parent_invite.team_id
    left join users guardian on guardian.id = parent_invite.guardian_user_id
    where parent_invite.token_hash = $1
    limit 1
    `,
    [hashParentInviteToken(token)]
  );
  const invite = inviteResult.rows[0];

  if (!invite) {
    return unavailable(token, "This parent invitation does not exist.");
  }

  if (invite.status === "revoked") {
    return {
      ...baseInvite(token, invite),
      available: false,
      unavailableReason: "This parent invitation was revoked."
    };
  }

  if (invite.status === "accepted") {
    return {
      ...baseInvite(token, invite),
      available: false,
      unavailableReason: "This parent invitation was already accepted."
    };
  }

  if (!invite.expires_at || new Date(invite.expires_at).getTime() <= Date.now()) {
    return {
      ...baseInvite(token, invite),
      available: false,
      unavailableReason: "This parent invitation has expired."
    };
  }

  return {
    ...baseInvite(token, invite),
    available: true,
    unavailableReason: null
  };
}

function baseInvite(token: string, invite: ParentInviteRow): ParentInviteAccessData {
  return {
    token,
    available: false,
    unavailableReason: null,
    inviteId: invite.id,
    teamId: invite.team_id,
    teamName: invite.team_name,
    playerId: invite.player_id,
    playerName: invite.player_name,
    guardianUserId: invite.guardian_user_id,
    guardianName: invite.guardian_name,
    guardianEmail: invite.guardian_email,
    expiresAt: invite.expires_at,
    acceptedAt: invite.accepted_at
  };
}

function unavailable(token: string, reason: string): ParentInviteAccessData {
  return {
    token,
    available: false,
    unavailableReason: reason,
    inviteId: null,
    teamId: null,
    teamName: null,
    playerId: null,
    playerName: null,
    guardianUserId: null,
    guardianName: null,
    guardianEmail: null,
    expiresAt: null,
    acceptedAt: null
  };
}
