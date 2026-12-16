-- Postgres-backed fixed-window rate limiter for the public registration intake.
-- A shared store (not an in-process counter) so the limit holds across web
-- instances behind the Docker/proxy setup. Keyed per-IP and per-embed-key. (AV-030)
create table if not exists registration_rate_limits (
  bucket_key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (bucket_key, window_start)
);

-- Supports the opportunistic GC of expired windows.
create index if not exists registration_rate_limits_window_idx
  on registration_rate_limits (window_start);
