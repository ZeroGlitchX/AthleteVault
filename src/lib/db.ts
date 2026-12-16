import { Pool, type QueryResultRow } from "pg";

let pool: Pool | undefined;

export function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required");
  }

  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      // Cap connections per web instance so concurrent server actions can't
      // exhaust Postgres; raise PG_POOL_MAX when running more web instances.
      max: Number(process.env.PG_POOL_MAX ?? 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      // Abort runaway queries and leaked transactions instead of pinning a
      // connection indefinitely.
      statement_timeout: Number(process.env.PG_STATEMENT_TIMEOUT_MS ?? 30_000),
      idle_in_transaction_session_timeout: 30_000,
      application_name: "athletevault"
    });
  }

  return pool;
}

export async function query<T extends QueryResultRow>(text: string, params: unknown[] = []) {
  return getPool().query<T>(text, params);
}
