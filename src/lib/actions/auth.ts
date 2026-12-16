"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAuthProvider, isDemoAuthEnabled } from "@/lib/auth-config";
import {
  BREAK_GLASS_COOKIE_NAME,
  getBreakGlassConfiguration,
  getRequestFingerprint,
  hashBreakGlassSessionToken
} from "@/lib/break-glass";
import {
  getOptionalCurrentUser,
  getUserEntryPoints,
  hasMultipleWorkspaceChoices,
  hashSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_SECONDS
} from "@/lib/current-user";
import { query } from "@/lib/db";
import { hashParentInviteToken } from "@/lib/parent-invites";
import {
  DEMO_COOKIE_NAME,
  DEMO_INDICATOR_COOKIE_NAME
} from "@/lib/demo-league";

type LoginUserRow = {
  id: string;
  is_minor: boolean;
};

type LoginDestination = "coach" | "team-admin" | "league-admin" | "parent";

const demoUserIds = new Set(["u_kyle", "u_chen"]);

export async function createDemoSession(formData: FormData) {
  if (!isDemoAuthEnabled()) {
    throw new Error("Local demo authentication is disabled.");
  }

  const userId = String(formData.get("userId") ?? "");
  const destination = parseDestination(String(formData.get("destination") ?? ""));
  const returnTo = safeReturnTo(String(formData.get("returnTo") ?? ""));

  if (!demoUserIds.has(userId) && !(await userMatchesParentInvite(userId, returnTo))) {
    throw new Error("This demo identity is not available.");
  }

  const userResult = await query<LoginUserRow>(
    "select id, is_minor from users where id = $1 limit 1",
    [userId]
  );

  if (!userResult.rows[0] || userResult.rows[0].is_minor) {
    throw new Error("This demo identity has not been seeded.");
  }

  const entryPoints = await getUserEntryPoints(userId);
  const redirectPath = returnTo || resolveDestination(destination, entryPoints);

  if (!redirectPath) {
    throw new Error("This account does not have access to the selected workspace.");
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_SECONDS * 1000);

  await query(
    `
    insert into auth_sessions (id, user_id, token_hash, expires_at)
    values ($1, $2, $3, $4)
    `,
    [randomUUID(), userId, hashSessionToken(token), expiresAt.toISOString()]
  );

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS
  });

  redirect(redirectPath);
}

export async function clearAppSessionCookies() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (sessionToken) {
    await query("delete from auth_sessions where token_hash = $1", [
      hashSessionToken(sessionToken)
    ]);
  }

  const demoToken = cookieStore.get(DEMO_COOKIE_NAME)?.value;

  if (demoToken) {
    await query("delete from auth_sessions where token_hash = $1", [
      hashSessionToken(demoToken)
    ]);
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(DEMO_COOKIE_NAME);
  cookieStore.delete(DEMO_INDICATOR_COOKIE_NAME);
}

export async function logout() {
  const currentUser = await getOptionalCurrentUser();
  const cookieStore = await cookies();
  const breakGlassToken = cookieStore.get(BREAK_GLASS_COOKIE_NAME)?.value;

  if (breakGlassToken) {
    const configuration = getBreakGlassConfiguration();
    const fingerprint = configuration
      ? await getRequestFingerprint(configuration.fingerprintPepper)
      : "configuration_unavailable";

    await query(
      `
      with deleted_session as (
        delete from break_glass_sessions
        where token_hash = $1
        returning user_id
      )
      insert into break_glass_auth_events (
        user_id,
        event_type,
        request_fingerprint,
        detail
      )
      select user_id, 'logout', $2, 'manual_logout'
      from deleted_session
      `,
      [hashBreakGlassSessionToken(breakGlassToken), fingerprint]
    );
    cookieStore.delete(BREAK_GLASS_COOKIE_NAME);
    redirect("/internal/break-glass?loggedOut=1");
  }

  // Demo sessions are app-owned regardless of the identity provider, so they
  // must be ended here — not routed to Clerk.
  if (currentUser?.authMethod === "demo") {
    const demoToken = cookieStore.get(DEMO_COOKIE_NAME)?.value;

    if (demoToken) {
      await query("delete from auth_sessions where token_hash = $1", [
        hashSessionToken(demoToken)
      ]);
    }

    cookieStore.delete(DEMO_COOKIE_NAME);
    cookieStore.delete(DEMO_INDICATOR_COOKIE_NAME);
    redirect("/login?loggedOut=1");
  }

  if (getAuthProvider() !== "local") {
    throw new Error("External-provider sessions must be ended through the identity provider.");
  }

  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    await query("delete from auth_sessions where token_hash = $1", [hashSessionToken(token)]);
  }

  if (currentUser || token) {
    cookieStore.delete(SESSION_COOKIE_NAME);
  }

  redirect("/login?loggedOut=1");
}

function parseDestination(value: string): LoginDestination {
  if (
    value === "coach" ||
    value === "team-admin" ||
    value === "league-admin" ||
    value === "parent"
  ) {
    return value;
  }

  return "coach";
}

function resolveDestination(
  destination: LoginDestination,
  entryPoints: Awaited<ReturnType<typeof getUserEntryPoints>>
) {
  if (
    destination === "league-admin" &&
    entryPoints.leagueAdminLeagueId &&
    entryPoints.leagueAdminLeagueCount === 1
  ) {
    return `/leagues/${entryPoints.leagueAdminLeagueId}/admin`;
  }

  if (
    destination === "team-admin" &&
    entryPoints.teamAdminTeamId &&
    entryPoints.teamAdminTeamCount === 1
  ) {
    return `/teams/${entryPoints.teamAdminTeamId}/admin`;
  }

  if (destination === "parent" && entryPoints.hasParentAccess) {
    return "/parent";
  }

  if (hasMultipleWorkspaceChoices(entryPoints)) {
    return "/workspaces";
  }

  if (entryPoints.coachTeamId) {
    return `/teams/${entryPoints.coachTeamId}`;
  }

  if (entryPoints.hasParentAccess) {
    return "/parent";
  }

  return null;
}

function safeReturnTo(value: string) {
  if (!value.startsWith("/") || value.startsWith("//")) {
    return "";
  }

  return value;
}

async function userMatchesParentInvite(userId: string, returnTo: string) {
  const token = parentInviteTokenFromPath(returnTo);

  if (!token) {
    return false;
  }

  const inviteResult = await query<{ id: string }>(
    `
    select id
    from parent_invites
    where token_hash = $1
      and guardian_user_id = $2
      and status = 'sent'
      and expires_at > now()
    limit 1
    `,
    [hashParentInviteToken(token), userId]
  );

  return Boolean(inviteResult.rows[0]);
}

function parentInviteTokenFromPath(path: string) {
  const match = path.match(/^\/parent-invite\/([^/?#]+)$/);
  return match?.[1] ?? "";
}
