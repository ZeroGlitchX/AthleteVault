"use server";

import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  BREAK_GLASS_COOKIE_NAME,
  BREAK_GLASS_SESSION_SECONDS,
  getBreakGlassConfiguration,
  getRequestFingerprint,
  hashBreakGlassSessionToken
} from "@/lib/break-glass";
import {
  verifyBreakGlassPassword,
  verifyTotp
} from "@/lib/break-glass-crypto";
import { getPool } from "@/lib/db";

type BreakGlassAdminRow = {
  id: string;
};

export type BreakGlassLoginState = {
  status: "idle" | "error";
  message: string;
};

export async function loginWithBreakGlass(
  _previousState: BreakGlassLoginState,
  formData: FormData
): Promise<BreakGlassLoginState> {
  const configuration = getBreakGlassConfiguration();

  if (!configuration) {
    return genericFailure();
  }

  const fingerprint = await getRequestFingerprint(configuration.fingerprintPepper);
  const client = await getPool().connect();
  let rateLimitLockHeld = false;

  try {
    await client.query("select pg_advisory_lock(hashtext($1))", [fingerprint]);
    rateLimitLockHeld = true;
    const recentFailures = await client.query<{ failure_count: string }>(
      `
      select count(*)::text as failure_count
      from break_glass_auth_events
      where request_fingerprint = $1
        and event_type = 'login_failed'
        and created_at > now() - interval '15 minutes'
      `,
      [fingerprint]
    );

    if (Number(recentFailures.rows[0]?.failure_count ?? 0) >= 5) {
      return {
        status: "error",
        message: "Emergency access is temporarily locked. Try again later."
      };
    }

    const username = String(formData.get("username") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const totp = String(formData.get("totp") ?? "");
    const passwordMatches = await verifyBreakGlassPassword(
      password,
      configuration.passwordHash
    );
    const totpMatches = configuration.totpSecret
      ? verifyTotp(totp, configuration.totpSecret)
      : true;
    const usernameMatches = username === configuration.username;
    const adminResult = await client.query<BreakGlassAdminRow>(
      `
      select local_user.id
      from users local_user
      join platform_roles platform_role on platform_role.user_id = local_user.id
      where lower(local_user.email) = $1
        and not local_user.is_minor
        and platform_role.role = 'platform_super_admin'
      limit 1
      `,
      [configuration.userEmail]
    );
    const admin = adminResult.rows[0];

    if (!usernameMatches || !passwordMatches || !totpMatches || !admin) {
      const failedChecks = [
        !usernameMatches ? "username" : null,
        !passwordMatches ? "password" : null,
        !totpMatches ? "totp" : null,
        !admin ? "platform_admin" : null
      ].filter(Boolean);
      const passwordInputFingerprint = createHmac(
        "sha256",
        configuration.fingerprintPepper
      )
        .update(password)
        .digest("hex")
        .slice(0, 12);

      await client.query(
        `
        insert into break_glass_auth_events (
          user_id,
          event_type,
          request_fingerprint,
          detail
        )
        values ($1, 'login_failed', $2, $3)
        `,
        [
          admin?.id ?? null,
          fingerprint,
          `failed_checks:${failedChecks.join(",")};password_length:${password.length};password_input_fp:${passwordInputFingerprint}`
        ]
      );
      return genericFailure();
    }

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + BREAK_GLASS_SESSION_SECONDS * 1000);

    await client.query("begin");
    await client.query(
      `
      insert into break_glass_sessions (id, user_id, token_hash, expires_at)
      values ($1, $2, $3, $4)
      `,
      [
        `bgs_${randomUUID()}`,
        admin.id,
        hashBreakGlassSessionToken(token),
        expiresAt.toISOString()
      ]
    );
    await client.query(
      `
      insert into break_glass_auth_events (
        user_id,
        event_type,
        request_fingerprint,
        detail
      )
      values ($1, 'login_succeeded', $2, $3)
      `,
      [admin.id, fingerprint, configuration.totpSecret ? "password_totp" : "password_only"]
    );
    await client.query("commit");

    const cookieStore = await cookies();
    cookieStore.set(BREAK_GLASS_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "strict",
      secure: true,
      path: "/",
      maxAge: BREAK_GLASS_SESSION_SECONDS
    });
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    console.error(
      "Break-glass authentication failed",
      error instanceof Error ? error.name : "UnknownError"
    );
    return genericFailure();
  } finally {
    if (rateLimitLockHeld) {
      await client
        .query("select pg_advisory_unlock(hashtext($1))", [fingerprint])
        .catch(() => undefined);
    }
    client.release();
  }

  redirect("/platform-admin?breakGlass=1");
}

function genericFailure(): BreakGlassLoginState {
  return {
    status: "error",
    message: "Emergency credentials could not be verified."
  };
}
