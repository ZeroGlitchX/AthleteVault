"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { getCurrentUser } from "@/lib/current-user";
import {
  assertLeagueRosterCapacity,
  assertLeagueWritable
} from "@/lib/entitlement";
import { getPool, query } from "@/lib/db";
import { userCanManageLeague } from "@/lib/dashboard";
import { buildParentClaimEmail, getAppBaseUrl, sendEmail } from "@/lib/email";
import { hashParentInviteToken } from "@/lib/parent-invites";

export type RegistrationAssignmentState = {
  status: "idle" | "success" | "error";
  message: string;
};

type RegistrationRow = {
  id: string;
  season_id: string;
  division_id: string | null;
  player_name: string;
  birthdate: string;
  skill_level:
    | "beginner"
    | "basic"
    | "intermediate"
    | "advanced"
    | "unknown"
    | null;
  balancing_notes: string | null;
  registration_status:
    | "pending"
    | "reviewed"
    | "assigned"
    | "waitlisted"
    | "withdrawn";
  source: string;
  guardian_email: string;
  consent_signed_at: string | null;
  verified_at: string | null;
  guardian_user_id: string | null;
  relationship_label: string | null;
  assigned_team_id: string | null;
  assigned_player_id: string | null;
};

type TeamRow = {
  id: string;
  name: string;
  organization_id: string;
  league_id: string | null;
  season_id: string | null;
  division_id: string | null;
  status: string;
};

export async function assignRegistrationToTeam(
  _previousState: RegistrationAssignmentState,
  formData: FormData
): Promise<RegistrationAssignmentState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const registrationId = String(formData.get("registrationId") ?? "");
    const teamId = String(formData.get("teamId") ?? "");

    if (!leagueId || !registrationId || !teamId) {
      throw new Error("League, registration, and team are required.");
    }

    if (!(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("You do not have permission to manage registrations for this league.");
    }

    const client = await getPool().connect();

    try {
      await client.query("begin");
      const registration = await requireLeagueRegistration(client, leagueId, registrationId);

      if (registration.registration_status === "withdrawn") {
        throw new Error("Withdrawn registrations cannot be assigned.");
      }

      if (registration.source === "guardian" && !registration.verified_at) {
        throw new Error("Verify the guardian before placing this registration on a team.");
      }

      if (registration.assigned_player_id) {
        throw new Error(
          "This registration is already on a team roster. Manage the player from the team roster."
        );
      }

      const team = await requireLeagueTeam(client, leagueId, teamId);

      if (team.status === "archived") {
        throw new Error("Restore this team before assigning registrations to it.");
      }

      if (team.season_id !== registration.season_id) {
        throw new Error("Choose a team in the same season as this registration.");
      }

      if (
        registration.division_id &&
        team.division_id &&
        team.division_id !== registration.division_id
      ) {
        throw new Error("Choose a team in the same division as this registration.");
      }

      // Re-pointing an already-assigned registration to a new team is allowed.
      await client.query(
        `
        update player_registrations
        set
          assigned_team_id = $3,
          assigned_by_user_id = $4,
          assigned_at = now(),
          registration_status = 'assigned',
          updated_at = now()
        where id = $1
          and league_id = $2
        `,
        [registrationId, leagueId, teamId, currentUser.id]
      );
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidateRegistrationPaths(leagueId);
    return { status: "success", message: "Registration assigned to the team." };
  } catch (error) {
    return errorState(error, "Registration could not be assigned.");
  }
}

export async function unassignRegistration(
  _previousState: RegistrationAssignmentState,
  formData: FormData
): Promise<RegistrationAssignmentState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const registrationId = String(formData.get("registrationId") ?? "");

    if (!leagueId || !registrationId) {
      throw new Error("League and registration are required.");
    }

    if (!(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("You do not have permission to manage registrations for this league.");
    }

    const client = await getPool().connect();

    try {
      await client.query("begin");
      const registration = await requireLeagueRegistration(client, leagueId, registrationId);

      if (registration.assigned_player_id) {
        throw new Error(
          "This registration is already on a team roster. Manage the player from the team roster."
        );
      }

      if (registration.registration_status !== "assigned") {
        await client.query("commit");
        return { status: "success", message: "This registration is already unassigned." };
      }

      await client.query(
        `
        update player_registrations
        set
          assigned_team_id = null,
          assigned_by_user_id = null,
          assigned_at = null,
          registration_status = 'reviewed',
          updated_at = now()
        where id = $1
          and league_id = $2
        `,
        [registrationId, leagueId]
      );
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidateRegistrationPaths(leagueId);
    return { status: "success", message: "Registration returned to the pool." };
  } catch (error) {
    return errorState(error, "Registration could not be returned to the pool.");
  }
}

export async function verifyGuardianRegistration(
  _previousState: RegistrationAssignmentState,
  formData: FormData
): Promise<RegistrationAssignmentState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const registrationId = String(formData.get("registrationId") ?? "");

    if (!leagueId || !registrationId) {
      throw new Error("League and registration are required.");
    }

    if (!(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("You do not have permission to manage registrations for this league.");
    }

    const client = await getPool().connect();

    try {
      await client.query("begin");
      const registration = await requireLeagueRegistration(client, leagueId, registrationId);

      if (registration.verified_at) {
        await client.query("commit");
        return { status: "success", message: "This guardian is already verified." };
      }

      await client.query(
        `
        update player_registrations
        set
          verified_at = now(),
          verified_by_user_id = $3,
          registration_status = case
            when registration_status = 'pending' then 'reviewed'
            else registration_status
          end,
          updated_at = now()
        where id = $1
          and league_id = $2
        `,
        [registrationId, leagueId, currentUser.id]
      );
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidateRegistrationPaths(leagueId);
    return { status: "success", message: "Guardian verified. This registration can now be assigned." };
  } catch (error) {
    return errorState(error, "Guardian could not be verified.");
  }
}

export async function promoteRegistrationToRoster(
  _previousState: RegistrationAssignmentState,
  formData: FormData
): Promise<RegistrationAssignmentState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const registrationId = String(formData.get("registrationId") ?? "");

    if (!leagueId || !registrationId) {
      throw new Error("League and registration are required.");
    }

    if (!(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("You do not have permission to manage registrations for this league.");
    }
    await assertLeagueWritable(leagueId);
    await assertLeagueRosterCapacity(leagueId);

    const client = await getPool().connect();
    let teamId = "";
    let guardianLinked = false;
    let claimToken: string | null = null;
    let claimInviteId: string | null = null;
    let claimEmail = "";
    let claimPlayerName = "";
    let claimTeamName = "";

    try {
      await client.query("begin");
      const registration = await requireLeagueRegistration(client, leagueId, registrationId);

      if (registration.assigned_player_id) {
        await client.query("commit");
        return { status: "success", message: "This registration is already on a team roster." };
      }

      if (registration.source === "guardian" && !registration.verified_at) {
        throw new Error("Verify the guardian before adding this registration to a roster.");
      }

      if (
        registration.registration_status !== "assigned" ||
        !registration.assigned_team_id
      ) {
        throw new Error("Assign this registration to a team before adding it to the roster.");
      }

      const team = await requireLeagueTeam(client, leagueId, registration.assigned_team_id);

      if (team.status === "archived") {
        throw new Error("Restore this team before adding registrations to its roster.");
      }

      teamId = team.id;
      const athleteId = `ath_${randomUUID()}`;
      const playerId = `p_${randomUUID()}`;
      const skillTags =
        registration.skill_level && registration.skill_level !== "unknown"
          ? [registration.skill_level]
          : [];

      await client.query(
        `
        insert into athletes (id, organization_id, league_id, legal_name, birthdate)
        values ($1, $2, $3, $4, $5::date)
        `,
        [
          athleteId,
          team.organization_id,
          team.league_id,
          registration.player_name,
          registration.birthdate
        ]
      );

      // Guardian linkage:
      // - Guardian-first registrations carry an authoritative, verified adult
      //   account: link it, record consent from the verification, and grant
      //   parent access directly (no email).
      // - Loose-contact registrations carry only a guardian email. Do NOT link a
      //   guardian or record consent on an unverified email match (AV-021). Create
      //   a tokened claim invite instead and email it; accepting the invite (with a
      //   verified email) is what links the guardian, records consent, and grants
      //   access. No account id is pinned at promotion — the claimant is resolved
      //   from the verified email at accept, so a stale email→account guess can't
      //   reject a legitimate claimant (AV-032).
      const authoritativeGuardianId = registration.guardian_user_id;
      guardianLinked = Boolean(authoritativeGuardianId);

      await client.query(
        `
        insert into players (
          id,
          team_id,
          athlete_id,
          name,
          birthdate,
          skill_tags,
          notes,
          guardian_user_id,
          guardian_consent_at
        )
        values ($1, $2, $3, $4, $5::date, $6, $7, $8, $9)
        `,
        [
          playerId,
          team.id,
          athleteId,
          registration.player_name,
          registration.birthdate,
          skillTags,
          registration.balancing_notes,
          authoritativeGuardianId,
          authoritativeGuardianId ? registration.verified_at : null
        ]
      );

      if (authoritativeGuardianId) {
        await client.query(
          `
          insert into athlete_guardians (athlete_id, guardian_user_id, relationship_label, is_primary)
          values ($1, $2, $3, true)
          on conflict (athlete_id, guardian_user_id) do update set
            relationship_label = excluded.relationship_label,
            is_primary = excluded.is_primary
          `,
          [athleteId, authoritativeGuardianId, registration.relationship_label]
        );
        await client.query(
          `
          insert into memberships (user_id, scope_type, scope_id, role)
          values ($1, 'team', $2, 'parent')
          on conflict (user_id, scope_type, scope_id, role) do nothing
          `,
          [authoritativeGuardianId, team.id]
        );
      } else {
        // Loose-contact: create a tokened claim invite (emailed after commit).
        // guardian_user_id is left null — the claimant is resolved from the
        // verified email at accept, not a promotion-time email guess (AV-032).
        const token = randomBytes(32).toString("base64url");
        const inviteId = `pi_${randomUUID()}`;
        await client.query(
          `
          insert into parent_invites (
            id, team_id, player_id, guardian_user_id, guardian_email,
            status, token_hash, expires_at, created_by_user_id
          )
          values ($1, $2, $3, $4, $5, 'queued', $6, now() + interval '7 days', $7)
          `,
          [
            inviteId,
            team.id,
            playerId,
            null,
            registration.guardian_email,
            hashParentInviteToken(token),
            currentUser.id
          ]
        );
        claimToken = token;
        claimInviteId = inviteId;
        claimEmail = registration.guardian_email;
        claimPlayerName = registration.player_name;
        claimTeamName = team.name;
      }

      await client.query(
        `
        update player_registrations
        set
          assigned_player_id = $3,
          updated_at = now()
        where id = $1
          and league_id = $2
        `,
        [registrationId, leagueId, playerId]
      );
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    let emailSent = false;
    if (claimToken && claimEmail) {
      const claimUrl = `${getAppBaseUrl()}/parent-invite/${claimToken}`;
      const message = buildParentClaimEmail({
        playerName: claimPlayerName,
        teamName: claimTeamName,
        claimUrl
      });
      const result = await sendEmail({
        to: claimEmail,
        subject: message.subject,
        html: message.html,
        text: message.text
      });
      if (result.ok) {
        emailSent = true;
        if (claimInviteId) {
          await query(
            `update parent_invites set status = 'sent', updated_at = now() where id = $1`,
            [claimInviteId]
          ).catch(() => {});
        }
      }
    }

    revalidateRegistrationPaths(leagueId);
    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/teams/${teamId}/roster`);
    revalidatePath(`/parent`);
    return {
      status: "success",
      message: guardianLinked
        ? "Registration added to the roster. The verified guardian was linked, consent recorded, and parent access granted."
        : emailSent
          ? `Registration added to the roster. A parent claim invite was emailed to ${claimEmail}.`
          : "Registration added to the roster. A parent claim invite was created, but the email could not be sent — check email configuration and resend."
    };
  } catch (error) {
    return errorState(error, "Registration could not be added to the roster.");
  }
}

async function requireLeagueRegistration(
  client: PoolClient,
  leagueId: string,
  registrationId: string
) {
  const result = await client.query<RegistrationRow>(
    `
    select
      id,
      season_id,
      division_id,
      player_name,
      birthdate::text,
      skill_level,
      balancing_notes,
      registration_status,
      source,
      guardian_email,
      consent_signed_at::text,
      verified_at::text,
      guardian_user_id,
      relationship_label,
      assigned_team_id,
      assigned_player_id
    from player_registrations
    where id = $1
      and league_id = $2
    for update
    `,
    [registrationId, leagueId]
  );
  const registration = result.rows[0];

  if (!registration) {
    throw new Error("Registration is not available in this league.");
  }

  return registration;
}

async function requireLeagueTeam(client: PoolClient, leagueId: string, teamId: string) {
  const result = await client.query<TeamRow>(
    `
    select id, name, organization_id, league_id, season_id, division_id, status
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

function revalidateRegistrationPaths(leagueId: string) {
  revalidatePath(`/leagues/${leagueId}/admin`);
  revalidatePath(`/leagues/${leagueId}/admin/registrations`);
}

function errorState(
  error: unknown,
  fallback: string
): RegistrationAssignmentState {
  return {
    status: "error",
    message: error instanceof Error ? error.message : fallback
  };
}
