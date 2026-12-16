import { query } from "@/lib/db";

export type RateLimitResult = {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSeconds: number;
};

// Fixed-window counter backed by Postgres so the limit holds across web instances
// (an in-process counter would not, behind the Docker/proxy setup). Each call
// atomically increments the bucket's current window and reports whether the count
// is still within `limit`. The window is aligned to `windowSeconds` so all
// requests in the same slice land on one row. (AV-030)
export async function checkRateLimit(
  bucketKey: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const result = await query<{ count: number; window_start: Date }>(
    `
    insert into registration_rate_limits (bucket_key, window_start, count)
    values (
      $1,
      to_timestamp(floor(extract(epoch from now()) / $2) * $2),
      1
    )
    on conflict (bucket_key, window_start)
      do update set count = registration_rate_limits.count + 1
    returning count, window_start
    `,
    [bucketKey, windowSeconds]
  );

  const row = result.rows[0];
  const count = Number(row.count);
  const resetAtMs = new Date(row.window_start).getTime() + windowSeconds * 1000;
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - Date.now()) / 1000));

  // Opportunistic GC of expired windows so the table stays bounded under a flood
  // of distinct keys. Best-effort and fire-and-forget — never blocks the request.
  if (Math.random() < 0.02) {
    void query(
      `delete from registration_rate_limits where window_start < now() - interval '1 hour'`
    ).catch(() => {});
  }

  return { allowed: count <= limit, count, limit, retryAfterSeconds };
}
