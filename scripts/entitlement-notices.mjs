#!/usr/bin/env node
// Daily entitlement notices (entitlement plan §8): renewal_30d before
// paid_through, expired at lapse (grace), locked when no open season remains.
// Idempotent via entitlement_notices' unique (org, kind, period) key.
// Cron this next to demo-reset:  node scripts/entitlement-notices.mjs

import { createClient } from "./db.mjs";

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM ?? "AthleteVault <noreply@athletevault.net>";
const APP_BASE_URL = (process.env.APP_BASE_URL ?? "https://athletevault.net").replace(/\/+$/, "");
const TEST_RECIPIENT = /@(example\.(com|org|net)|.*\.local|.*\.invalid|.*\.test)$/i;

const client = createClient();
await client.connect();

const KINDS = [
  {
    kind: "renewal_30d",
    where: "s.paid_through > now() and s.paid_through <= now() + interval '30 days'",
    subject: (league) => `${league} — your AthleteVault year ends soon`,
    body: (league, url) =>
      `Your AthleteVault subscription for ${league} ends within 30 days. There is no auto-renewal — renew from League Ops whenever you're ready: ${url}`
  },
  {
    kind: "expired",
    where: `s.paid_through <= now() and exists (
      select 1 from seasons season where season.league_id = league.id and season.status = 'open'
    )`,
    subject: (league) => `${league} — subscription ended (season access continues)`,
    body: (league, url) =>
      `Your AthleteVault subscription for ${league} has ended. You keep full access through the end of the current season. Renew from League Ops to keep access after it ends: ${url}`
  },
  {
    kind: "locked",
    where: `s.paid_through <= now() and not exists (
      select 1 from seasons season where season.league_id = league.id and season.status = 'open'
    )`,
    subject: (league) => `${league} — league management is paused`,
    body: (league, url) =>
      `Your AthleteVault subscription for ${league} has ended and its last season is closed, so league management is paused. All records are preserved and read access continues. Renew any time to pick up where you left off: ${url}`
  }
];

let sent = 0;
for (const spec of KINDS) {
  const due = await client.query(
    `
    select
      s.organization_id,
      s.paid_through,
      league.id as league_id,
      league.name as league_name
    from account_subscriptions s
    join leagues league on league.organization_id = s.organization_id
    where s.subscription_status <> 'beta'
      and s.paid_through is not null
      and ${spec.where}
      and not exists (
        select 1 from entitlement_notices notice
        where notice.organization_id = s.organization_id
          and notice.kind = $1
          and notice.period_paid_through = s.paid_through
      )
    `,
    [spec.kind]
  );

  for (const row of due.rows) {
    const admins = await client.query(
      `
      select distinct u.email
      from memberships m
      join users u on u.id = m.user_id
      where m.scope_type = 'league' and m.scope_id = $1
        and m.role = 'league_admin' and not u.is_minor
      `,
      [row.league_id]
    );
    const url = `${APP_BASE_URL}/leagues/${row.league_id}/admin`;
    for (const admin of admins.rows) {
      if (TEST_RECIPIENT.test(admin.email) || !RESEND_API_KEY) {
        continue;
      }
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: EMAIL_FROM,
          to: admin.email,
          subject: spec.subject(row.league_name),
          text: spec.body(row.league_name, url)
        })
      });
      if (!response.ok) {
        console.error(`send failed (${spec.kind} -> ${admin.email}): ${response.status}`);
      } else {
        sent += 1;
      }
    }
    // period_paid_through must be the exact server-side value: a JS Date
    // round-trip truncates Postgres microseconds and breaks the dedup key.
    await client.query(
      `
      insert into entitlement_notices (organization_id, kind, period_paid_through)
      select organization_id, $2, paid_through
      from account_subscriptions
      where organization_id = $1
      on conflict do nothing
      `,
      [row.organization_id, spec.kind]
    );
    console.log(`${spec.kind}: ${row.league_name}`);
  }
}

console.log(`Entitlement notices complete. Emails sent: ${sent}.`);
await client.end();
