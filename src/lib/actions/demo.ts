"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hashSessionToken } from "@/lib/current-user";
import { query } from "@/lib/db";
import {
  DEMO_COOKIE_NAME,
  DEMO_INDICATOR_COOKIE_NAME,
  DEMO_SESSION_SECONDS,
  getDemoPersona,
  isDemoLeagueEnabled
} from "@/lib/demo-league";

export async function enterDemoSession(formData: FormData) {
  if (!isDemoLeagueEnabled()) {
    throw new Error("The demo league is disabled.");
  }

  const persona = getDemoPersona(String(formData.get("persona") ?? ""));

  if (!persona) {
    throw new Error("Choose a supported demo persona.");
  }

  const userResult = await query<{ id: string }>(
    "select id from users where id = $1 limit 1",
    [persona.userId]
  );

  if (!userResult.rows[0]) {
    throw new Error("The demo league is being refreshed — try again in a minute.");
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DEMO_SESSION_SECONDS * 1000);

  await query(
    `insert into auth_sessions (id, user_id, token_hash, expires_at)
     values ($1, $2, $3, $4)`,
    [randomUUID(), persona.userId, hashSessionToken(token), expiresAt.toISOString()]
  );

  const cookieStore = await cookies();
  const priorToken = cookieStore.get(DEMO_COOKIE_NAME)?.value;

  if (priorToken) {
    await query("delete from auth_sessions where token_hash = $1", [
      hashSessionToken(priorToken)
    ]);
  }

  const secure = process.env.NODE_ENV === "production";
  cookieStore.set(DEMO_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: DEMO_SESSION_SECONDS
  });
  cookieStore.set(DEMO_INDICATOR_COOKIE_NAME, "1", {
    httpOnly: false,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: DEMO_SESSION_SECONDS
  });

  redirect(persona.target);
}

export async function exitDemoSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(DEMO_COOKIE_NAME)?.value;

  if (token) {
    await query("delete from auth_sessions where token_hash = $1", [
      hashSessionToken(token)
    ]);
  }

  cookieStore.delete(DEMO_COOKIE_NAME);
  cookieStore.delete(DEMO_INDICATOR_COOKIE_NAME);
  redirect("/");
}
