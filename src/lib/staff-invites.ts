import { createHash } from "node:crypto";
import { query } from "@/lib/db";

export type StaffInviteAccessData = {
  available: boolean;
  unavailableReason: string | null;
  inviteId: string | null;
  leagueId: string | null;
  leagueName: string | null;
  teamId: string | null;
  teamName: string | null;
  inviteeName: string | null;
  inviteeEmail: string | null;
  role: "team_head_coach" | "team_assistant_coach" | null;
  expiresAt: string | null;
  acceptedAt: string | null;
};

type StaffInviteRow = {
  id: string;
  league_id: string;
  league_name: string;
  team_id: string;
  team_name: string;
  invitee_name: string | null;
  invitee_email: string;
  role: "team_head_coach" | "team_assistant_coach";
  status: "queued" | "sent" | "accepted" | "revoked";
  expires_at: string;
  accepted_at: string | null;
};

export function hashStaffInviteToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getStaffInviteAccessData(
  token: string
): Promise<StaffInviteAccessData> {
  const result = await query<StaffInviteRow>(
    `
    select
      invite.id,
      invite.league_id,
      league.name as league_name,
      invite.team_id,
      team.name as team_name,
      invite.invitee_name,
      invite.invitee_email,
      invite.role,
      invite.status,
      invite.expires_at::text,
      invite.accepted_at::text
    from league_staff_invites invite
    join leagues league on league.id = invite.league_id
    join teams team
      on team.id = invite.team_id
     and team.league_id = invite.league_id
    where invite.token_hash = $1
    limit 1
    `,
    [hashStaffInviteToken(token)]
  );
  const invite = result.rows[0];

  if (!invite) {
    return unavailable("This staff invitation does not exist.");
  }

  if (invite.status === "revoked") {
    return {
      ...baseInvite(invite),
      available: false,
      unavailableReason: "This staff invitation was revoked."
    };
  }

  if (invite.status === "accepted") {
    return {
      ...baseInvite(invite),
      available: false,
      unavailableReason: "This staff invitation was already accepted."
    };
  }

  if (new Date(invite.expires_at).getTime() <= Date.now()) {
    return {
      ...baseInvite(invite),
      available: false,
      unavailableReason: "This staff invitation has expired."
    };
  }

  return {
    ...baseInvite(invite),
    available: true,
    unavailableReason: null
  };
}

function baseInvite(invite: StaffInviteRow): StaffInviteAccessData {
  return {
    available: false,
    unavailableReason: null,
    inviteId: invite.id,
    leagueId: invite.league_id,
    leagueName: invite.league_name,
    teamId: invite.team_id,
    teamName: invite.team_name,
    inviteeName: invite.invitee_name,
    inviteeEmail: invite.invitee_email,
    role: invite.role,
    expiresAt: invite.expires_at,
    acceptedAt: invite.accepted_at
  };
}

function unavailable(reason: string): StaffInviteAccessData {
  return {
    available: false,
    unavailableReason: reason,
    inviteId: null,
    leagueId: null,
    leagueName: null,
    teamId: null,
    teamName: null,
    inviteeName: null,
    inviteeEmail: null,
    role: null,
    expiresAt: null,
    acceptedAt: null
  };
}
