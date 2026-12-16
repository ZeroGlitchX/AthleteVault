import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";

const requestSchema = z.object({
  source: z.enum(["global_render", "service_worker", "client_runtime"]),
  digest: z
    .string()
    .max(120)
    .regex(/^[A-Za-z0-9_-]+$/)
    .nullable()
    .optional()
});

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);

  if (contentLength > 2048) {
    return new NextResponse(null, { status: 413 });
  }

  try {
    const parsed = requestSchema.parse(await request.json());
    const release = process.env.APP_RELEASE?.slice(0, 120) || null;
    const digest = parsed.digest || null;
    const fingerprint = createHash("sha256")
      .update(`${parsed.source}:${digest ?? "unknown"}:${release ?? "local"}`)
      .digest("hex");

    await query(
      `
      insert into app_error_events (
        fingerprint,
        source,
        digest,
        release
      )
      values ($1, $2, $3, $4)
      on conflict (fingerprint) do update set
        occurrence_count = app_error_events.occurrence_count + 1,
        last_seen_at = now()
      `,
      [fingerprint, parsed.source, digest, release]
    );

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { ok: false, error: "Invalid monitoring event." },
        { status: 400 }
      );
    }

    console.error("Unable to record client error event");
    return NextResponse.json(
      { ok: false, error: "Monitoring unavailable." },
      { status: 503 }
    );
  }
}
