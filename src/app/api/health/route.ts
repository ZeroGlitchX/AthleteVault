import { NextResponse } from "next/server";
import { Client } from "pg";

export async function GET() {
  const startedAt = Date.now();
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    return NextResponse.json(
      {
        ok: false,
        service: "athletevault",
        database: "missing DATABASE_URL"
      },
      { status: 500 }
    );
  }

  const client = new Client({ connectionString: databaseUrl });

  try {
    await client.connect();
    const result = await client.query<{
      now: string;
      schema_ready: boolean;
    }>(
      `
      select
        now() as now,
        to_regclass('public.users') is not null
          and to_regclass('public.external_identities') is not null
          and to_regclass('public.platform_roles') is not null
          and to_regclass('public.break_glass_sessions') is not null
          and to_regclass('public.teams') is not null
          and to_regclass('public.games') is not null
          and to_regclass('public.app_error_events') is not null
          as schema_ready
      `
    );
    const schemaReady = result.rows[0]?.schema_ready ?? false;

    return NextResponse.json({
      ok: schemaReady,
      service: "athletevault",
      database: "reachable",
      schema: schemaReady ? "ready" : "incomplete",
      databaseTime: result.rows[0]?.now,
      latencyMs: Date.now() - startedAt
    }, { status: schemaReady ? 200 : 503 });
  } catch (error) {
    console.error(
      "AthleteVault readiness check failed",
      error instanceof Error ? error.name : "UnknownError"
    );
    return NextResponse.json(
      {
        ok: false,
        service: "athletevault",
        database: "unreachable"
      },
      { status: 500 }
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}
