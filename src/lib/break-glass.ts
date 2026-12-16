import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { query } from "@/lib/db";

export const BREAK_GLASS_COOKIE_NAME = "athletevault_break_glass";
export const BREAK_GLASS_SESSION_SECONDS = 30 * 60;

type BreakGlassUserRow = {
  id: string;
  name: string;
  email: string;
};

export function isBreakGlassEnabled() {
  return process.env.BREAK_GLASS_ENABLED === "true";
}

export function getBreakGlassConfiguration() {
  if (!isBreakGlassEnabled()) {
    return null;
  }

  const username = process.env.BREAK_GLASS_USERNAME?.trim();
  const passwordHash = process.env.BREAK_GLASS_PASSWORD_HASH?.trim();
  // Optional: leave blank for password-only sign-in; set a Base32 seed to
  // require an authenticator code as a second factor.
  const totpSecret = process.env.BREAK_GLASS_TOTP_SECRET?.trim() || null;
  const userEmail = process.env.BREAK_GLASS_USER_EMAIL?.trim().toLowerCase();
  const fingerprintPepper = process.env.BREAK_GLASS_FINGERPRINT_PEPPER?.trim();

  if (!username || !passwordHash || !userEmail || !fingerprintPepper) {
    throw new Error(
      "Break-glass authentication is enabled but its required environment values are incomplete."
    );
  }

  return { username, passwordHash, totpSecret, userEmail, fingerprintPepper };
}

export function hashBreakGlassSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getBreakGlassUser(): Promise<BreakGlassUserRow | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(BREAK_GLASS_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const result = await query<BreakGlassUserRow>(
    `
    update break_glass_sessions session
    set last_seen_at = now()
    from users local_user
    where session.token_hash = $1
      and session.expires_at > now()
      and local_user.id = session.user_id
      and exists (
        select 1
        from platform_roles platform_role
        where platform_role.user_id = local_user.id
          and platform_role.role = 'platform_super_admin'
      )
    returning local_user.id, local_user.name, local_user.email
    `,
    [hashBreakGlassSessionToken(token)]
  );

  if (!result.rows[0]) {
    return null;
  }

  return result.rows[0];
}

export async function getRequestFingerprint(pepper: string) {
  const requestHeaders = await headers();
  const forwardedFor = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  const address = forwardedFor || requestHeaders.get("x-real-ip") || "unknown";
  const userAgent = requestHeaders.get("user-agent") || "unknown";

  return createHash("sha256")
    .update(`${pepper}:${address}:${userAgent}`)
    .digest("hex");
}

export async function userIsPlatformSuperAdmin(userId: string) {
  const result = await query<{ allowed: boolean }>(
    `
    select exists (
      select 1
      from platform_roles
      where user_id = $1
        and role = 'platform_super_admin'
    ) as allowed
    `,
    [userId]
  );

  return result.rows[0]?.allowed ?? false;
}
