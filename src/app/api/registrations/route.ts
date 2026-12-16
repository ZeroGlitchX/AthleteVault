import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

// Public, unauthenticated intake for the league-controlled registration form.
// A submission carries the season's opaque embed key; we accept it only while
// that season's registration window is open. One accepted submission becomes one
// pending player_registrations row (source 'embedded_form'); no account or email
// is created here — that happens later at League Ops placement/promotion.

const MAX_BODY_BYTES = 8192;

// Public-endpoint rate limits per fixed window, all env-overridable. Per-IP guards
// against a single flooder; per-embed-key caps abuse of one published form link
// even from rotating IPs. (AV-030)
const RATE_WINDOW_SECONDS = Number(process.env.REGISTRATION_RATE_WINDOW_SECONDS ?? 60);
const RATE_LIMIT_PER_IP = Number(process.env.REGISTRATION_RATE_LIMIT_IP ?? 10);
const RATE_LIMIT_PER_KEY = Number(process.env.REGISTRATION_RATE_LIMIT_KEY ?? 60);

const bodySchema = z.object({
  key: z.string().trim().min(1).max(128),
  player_name: z.string().trim().min(1).max(120),
  birthdate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "birthdate must be YYYY-MM-DD")
    .refine((value) => {
      // Reject roll-over dates (e.g. 2026-02-30, which Date silently rolls to
      // Mar 2) so a bad date is a clean 400 here rather than a DB cast 503 later.
      const [y, m, d] = value.split("-").map(Number);
      const date = new Date(Date.UTC(y, m - 1, d));
      return (
        date.getUTCFullYear() === y &&
        date.getUTCMonth() === m - 1 &&
        date.getUTCDate() === d
      );
    }, "birthdate is not a real calendar date"),
  grade: z.string().trim().max(40).optional().nullable(),
  skill_level: z
    .enum(["beginner", "basic", "intermediate", "advanced", "unknown"])
    .optional()
    .nullable(),
  guardian_name: z.string().trim().min(1).max(160),
  guardian_email: z.string().trim().toLowerCase().email().max(254),
  guardian_phone: z.string().trim().max(40).optional().nullable(),
  relationship_label: z.string().trim().max(60).optional().nullable(),
  requested_teammate: z.string().trim().max(160).optional().nullable(),
  preferred_coach: z.string().trim().max(160).optional().nullable(),
  preferred_team: z.string().trim().max(160).optional().nullable(),
  balancing_notes: z.string().trim().max(1000).optional().nullable(),
  consent_agree: z.literal(true),
  consent_signer_name: z.string().trim().min(1).max(160),
  // Honeypot — hidden in the form, always empty for real users. Bots that fill
  // it get a success response but no row is written.
  website: z.string().max(200).optional()
});

// Read the body but stop once `max` bytes are exceeded — bounds memory regardless
// of the Content-Length header, which a client can omit or falsify. Returns null
// when the body is over the cap.
async function readBodyWithinLimit(request: Request, max: number): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) {
    return "";
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > max) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  }

  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8");
}

// Best client IP from the proxy headers; falls back to a constant so a missing
// header degrades to one shared bucket rather than throwing.
function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function tooManyRequests(retryAfterSeconds: number) {
  return NextResponse.json(
    { ok: false, error: "Too many registration attempts. Please try again shortly." },
    { status: 429, headers: { "retry-after": String(retryAfterSeconds) } }
  );
}

// Retry-after seconds when the bucket is over its limit, else null. Fails open on
// a limiter error — a limiter blip must not take the whole endpoint down.
async function rateLimitRetryAfter(bucketKey: string, limit: number): Promise<number | null> {
  try {
    const result = await checkRateLimit(bucketKey, limit, RATE_WINDOW_SECONDS);
    return result.allowed ? null : result.retryAfterSeconds;
  } catch (error) {
    console.error("registration rate-limit check failed (failing open)", error);
    return null;
  }
}

export async function POST(request: Request) {
  // Per-IP flood guard, before we read the body. (AV-030)
  const ipRetryAfter = await rateLimitRetryAfter(`reg:ip:${clientIp(request)}`, RATE_LIMIT_PER_IP);
  if (ipRetryAfter !== null) {
    return tooManyRequests(ipRetryAfter);
  }

  // Early reject when the header already declares an over-cap body...
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, error: "Payload too large." }, { status: 413 });
  }

  // ...but enforce the real cap on the bytes actually read.
  const raw = await readBodyWithinLimit(request, MAX_BODY_BYTES);
  if (raw === null) {
    return NextResponse.json({ ok: false, error: "Payload too large." }, { status: 413 });
  }

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(JSON.parse(raw));
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { ok: false, error: "Please check the form fields and try again." },
        { status: 400 }
      );
    }
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  // Honeypot tripped: pretend success, write nothing.
  if (parsed.website && parsed.website.trim().length > 0) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  // Per-embed-key guard so one published key can't be used to flood the pool. (AV-030)
  const keyRetryAfter = await rateLimitRetryAfter(`reg:key:${parsed.key}`, RATE_LIMIT_PER_KEY);
  if (keyRetryAfter !== null) {
    return tooManyRequests(keyRetryAfter);
  }

  try {
    const season = await query<{
      id: string;
      league_id: string | null;
      status: string;
      registration_open: boolean;
    }>(
      `select id, league_id, status, registration_open
       from seasons
       where registration_embed_key = $1
       limit 1`,
      [parsed.key]
    );
    const seasonRow = season.rows[0];

    if (!seasonRow || !seasonRow.league_id) {
      return NextResponse.json(
        { ok: false, error: "This registration link is not valid." },
        { status: 404 }
      );
    }

    if (
      !seasonRow.registration_open ||
      seasonRow.status === "closed" ||
      seasonRow.status === "archived"
    ) {
      return NextResponse.json(
        { ok: false, error: "Registration for this season is closed." },
        { status: 410 }
      );
    }

    await query(
      `
      insert into player_registrations (
        id, league_id, season_id, player_name, birthdate, grade,
        guardian_name, guardian_email, guardian_phone, relationship_label,
        requested_teammate, preferred_coach, preferred_team, skill_level, balancing_notes,
        registration_status, payment_status, waiver_status, source,
        consent_signer_name, consent_signed_at
      )
      values (
        $1, $2, $3, $4, $5::date, $6,
        $7, $8, $9, $10,
        $11, $12, $13, $14, $15,
        'pending', 'not_applicable', 'received', 'embedded_form',
        $16, now()
      )
      `,
      [
        `reg_${randomUUID()}`,
        seasonRow.league_id,
        seasonRow.id,
        parsed.player_name,
        parsed.birthdate,
        parsed.grade ?? null,
        parsed.guardian_name,
        parsed.guardian_email,
        parsed.guardian_phone ?? null,
        parsed.relationship_label ?? "Parent",
        parsed.requested_teammate ?? null,
        parsed.preferred_coach ?? null,
        parsed.preferred_team ?? null,
        parsed.skill_level ?? null,
        parsed.balancing_notes ?? null,
        parsed.consent_signer_name
      ]
    );

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("Unable to record registration", error);
    return NextResponse.json(
      { ok: false, error: "Registration could not be submitted. Please try again." },
      { status: 503 }
    );
  }
}
