# AthleteVault

**Youth basketball league management with built-in coaching intelligence.**

![AthleteVault landing page](.github/screenshots/home.png)

AthleteVault gives a youth basketball league one place to run its season, from
registration through playoffs, and gives its coaches decision support on game day.

- **Leagues** get a public league site with guardian-first player registration and
  coach applications, plus League Ops for seasons, divisions, teams, scheduling,
  official results, standings, and postseason.
- **Coaches** get a team workspace for roster, schedule, attendance, and pre-game
  summaries, plus **Bench Notes**: explainable lineup and practice suggestions from
  an AI provider (Anthropic), with a rules-based fallback. Player names are replaced
  with aliases before anything leaves the server.
- **Parents** get a read-only family portal with schedules, RSVPs, team news,
  standings, and calendar export.
- **Scorekeepers** keep score from a phone, with period tracking and audited undo.
- **Platform admins** provision leagues and manage roles from a single console.

Built with Next.js 16, React 19, TypeScript, Tailwind CSS, and PostgreSQL 17, and
packaged with Docker Compose. Clerk (sign-in), Stripe (league checkout), Resend
(email), and Anthropic (Bench Notes) are all optional. The app runs fully offline
with seeded demo data.

> **Archived project.** AthleteVault has been decommissioned. The hosted service,
> its domain, and its Stripe, Clerk, and Resend integrations are shut down, and no
> production data exists. The source is published as-is for anyone who wants to
> run, study, or fork it. Bring your own keys for any third-party service.

## Quick Start

```bash
cp .env.example .env
docker compose up -d --build
docker compose exec web npm run db:reset
docker compose exec web npm run db:seed
```

The defaults run fully offline with seeded local sessions. No Clerk, Stripe,
Resend, or Anthropic keys are required: those features stay disabled or fall
back to built-in behavior until you add keys.

### Default super admin

`.env.example` ships with a default platform super-admin login:

| Field    | Value                                      |
| -------- | ------------------------------------------ |
| URL      | `/internal/break-glass`                    |
| Username | `superadmin`                               |
| Password | `changeme`                                 |

The account opens the platform console at `/platform-admin`. **Change it
before exposing the app to anyone.** Run `npm run auth:generate-break-glass`
and paste the printed values into `.env`. To require an authenticator code as
well, set `BREAK_GLASS_TOTP_SECRET`. When it is blank, sign-in is password-only.

## Screenshots

All screenshots show the fictional seeded demo league (Northstar Hoops AAU).

### Public site

<table>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/pricing.png" alt="Pricing"><br><sub>Pricing</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/get-started.png" alt="Get started"><br><sub>Get started</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/home-demo-league.png" alt="One-click demo league"><br><sub>One-click demo league</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/league-site.png" alt="League site"><br><sub>League site</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/registration.png" alt="Guardian-first player registration"><br><sub>Guardian-first player registration</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/coach-application.png" alt="Coach application"><br><sub>Coach application</sub></td>
  </tr>
</table>

### Coach workspace

<table>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/coach-workspace.png" alt="Coach view"><br><sub>Coach view</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/coach-bench-notes.png" alt="Bench Notes"><br><sub>Bench Notes</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/coach-bench-notes-history.png" alt="Bench Notes history"><br><sub>Bench Notes history</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/coach-pregame.png" alt="Pre-game summary"><br><sub>Pre-game summary</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/coach-roster.png" alt="Roster"><br><sub>Roster</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/coach-schedule.png" alt="Schedule"><br><sub>Schedule</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/coach-game.png" alt="Game detail"><br><sub>Game detail</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/coach-standings.png" alt="Standings and postseason"><br><sub>Standings and postseason</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/coach-team-manage.png" alt="Team management"><br><sub>Team management</sub></td>
    <td width="50%"></td>
  </tr>
</table>

### League Ops

<table>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/league-ops.png" alt="League overview"><br><sub>League overview</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/league-schedule.png" alt="League schedule"><br><sub>League schedule</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/league-registrations.png" alt="Registration pool"><br><sub>Registration pool</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/league-results.png" alt="Official results"><br><sub>Official results</sub></td>
  </tr>
</table>

### Parents, sign-in, and platform admin

<table>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/parent-portal.png" alt="Parent portal"><br><sub>Parent portal</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/login.png" alt="Sign-in (seeded local sessions)"><br><sub>Sign-in (seeded local sessions)</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/break-glass-login.png" alt="Super-admin login"><br><sub>Super-admin login</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/platform-admin.png" alt="Platform console"><br><sub>Platform console</sub></td>
  </tr>
</table>

### Legal pages

<table>
  <tr>
    <td width="50%" valign="top"><img src=".github/screenshots/privacy.png" alt="Privacy policy"><br><sub>Privacy policy</sub></td>
    <td width="50%" valign="top"><img src=".github/screenshots/terms.png" alt="Terms of service"><br><sub>Terms of service</sub></td>
  </tr>
</table>

### Mobile

<table>
  <tr>
    <td valign="top"><img src=".github/screenshots/mobile-home.png" alt="Landing page on a phone" width="300"><br><sub>Landing page</sub></td>
    <td valign="top"><img src=".github/screenshots/mobile-scoreboard.png" alt="Phone scoreboard" width="300"><br><sub>Phone scoreboard</sub></td>
  </tr>
</table>

## Current Capabilities

- Multi-team Coach Workspace with roster, schedule, attendance, and conflict context
- Head-coach Team Management and modular League Ops for seasons, divisions, teams, staff, rules, and scheduling
- Simple preseason, regular-season, and manually scheduled postseason workflows
- Division standings from locked results and automatic display of scheduled postseason rounds
- Read-only standings access for authenticated coaches, team operators, and parents
- Audited League Ops editing for untouched official game schedules
- League-wide operational announcements and configurable tie-break policy
- Printable scoresheets and auditable post-game official results
- Optional phone-first home/away scoreboard with period tracking and audited undo
- Parent invitations, scoped parent portal, and child data-request workflows
- Secure staff invitation claims tied to a verified Clerk email and scoped team role
- Game availability and coach-selected pre-game context
- Explainable lineup options and editable 60–90 minute practice plans
- Provider-neutral Bench Notes generation with validation and rules-based fallback
- Saved lineup/practice decisions with append-only history and coach attribution
- Printable/tablet pre-game summary
- AI provider usage, token, latency, fallback, and estimated-cost logging
- Installable PWA shell with a privacy-safe offline fallback
- Privacy-minimized error monitoring and readiness health checks
- Verified PostgreSQL backup and restore workflow
- Self-serve league purchase: Stripe Checkout with webhook-provisioned league shells
- Public marketing site: homepage, interactive /pricing, /get-started, /privacy and /terms
- League microsites on readable slugs with guardian-first registration and coach applications
- Transactional email via Resend with per-recipient delivery logging
- Public demo league with one-click role personas and nightly reset
- Parent RSVP circles with team-wide tallies shared across coach and parent surfaces

## Stack

- Next.js 16 and React 19
- TypeScript and Tailwind CSS
- PostgreSQL 17
- Docker Compose
- Nginx development HTTPS proxy
- Clerk identity adapter with AthleteVault-owned role and membership authorization
- Audited platform role console and optional local password-plus-TOTP emergency access
- Anthropic adapter behind a provider-neutral structured-output contract
- Stripe Checkout (payment mode) with signature-verified webhooks
- Resend transactional email adapter
- Caddy auto-TLS edge in production (`compose.prod.yml`)

## Development Checkpoint — June 21, 2026

The primary role and workspace model is now in place:

- Head coaches receive Coach View plus Team Management; assistant coaches receive
  Coach View without team-administration authority.
- League administrators operate through a league-scoped console and do not
  inherit Bench Notes unless they also hold a direct coaching membership.
- Clerk, local seeded sessions, break-glass recovery, and the development role
  harness all resolve through the same AthleteVault authorization boundary.
- Team, roster, schedule, news, parent, coaching, and League Ops surfaces use a
  shared mobile-first navigation and workspace-context language.
- Ask the Bench accepts a bounded coach question, considers saved practice-plan
  edits, validates provider output, and records a deterministic fallback.

## Development Checkpoint — July 14, 2026

The production deployment shape was established:

- A single VPS ran Docker Compose with the Next.js standalone runner, a Caddy
  auto-TLS edge, and Postgres 17; deploys via `scripts/deploy-vps.sh`; nightly
  demo-reset and database-backup crons.
- Monetization worked end-to-end in Stripe test mode: /start-league checkout
  ($100 setup + $300/year per full 100-player block), webhook-settled orders,
  and automatic league-shell provisioning — verified by a real test purchase.
- The public demo league offers one-click personas for every role; demo Bench
  Notes run on a cheaper model behind a daily anti-abuse ceiling.
- Guardian-first registration, verified-email claims, recorded consent, parent
  data requests, and the league privacy review surface implement the COPPA
  pillars; /privacy and /terms document actual behavior (attorney review
  pending).
- Remaining before public launch: entitlement gating on paid_through, a
  CSRF/security pass, Clerk production instance, Stripe live keys, PDF
  scoresheets, and offsite backup replication.

## Local Development

### 1. Configure the environment

Copy the example file and edit the ignored local file:

```bash
cp .env.example .env
```

Important development values:

```env
HTTP_PORT=8080
HTTPS_PORT=3443
DEV_HOSTNAME=athletevault.local
DEV_CERT_IPS=127.0.0.1
NEXT_ALLOWED_ORIGINS=athletevault.local,localhost,127.0.0.1
```

Add every LAN or public IP used by a development client to both
`DEV_CERT_IPS` and `NEXT_ALLOWED_ORIGINS`.

Authentication defaults to seeded local sessions:

```env
AUTH_PROVIDER=local
ALLOW_DEMO_AUTH=true
```

Local seeded login and Clerk are intentionally separate runtime modes. For
offline/local workflow testing, use the values above and recreate the web
container. For normal identity verification, use `AUTH_PROVIDER=clerk` and
`ALLOW_DEMO_AUTH=false`. AthleteVault does not show seeded login buttons beside
Clerk because that would create an easy production authentication bypass.

For permission testing while Clerk remains enabled, a separate development-only
role harness can be enabled:

```env
AUTH_PROVIDER=clerk
ALLOW_DEMO_AUTH=false
ENABLE_DEMO_LEAGUE=true
```

Run the app with `npm run dev`, then open `/login`. Curated assistant-coach,
head-coach, league-admin, parent, and scorekeeper fixtures appear below the
normal Clerk gateway. The override uses a short-lived local session, displays a
visible warning banner, and cannot run when `NODE_ENV=production`.

To exercise the production identity boundary locally, create a Clerk
development instance and set:

```env
AUTH_PROVIDER=clerk
ALLOW_DEMO_AUTH=false
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/login
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/login
```

Clerk verifies identity; AthleteVault continues to own team, league, parent,
and scorekeeper authorization. Password recovery stays inside Clerk. Staff and
parent invitation pages offer invitation-aware sign-in and account creation,
then return the verified user to the original claim URL. A verified Clerk email
links to an existing adult AthleteVault user when the normalized emails match.
Otherwise, it creates an account with no workspace permissions.

The primary login page embeds Clerk inside AthleteVault's own card and applies
the AthleteVault visual system. Dedicated `/sign-in` and `/sign-up` routes remain
as styled fallbacks for invitation redirects and multi-step verification.

Platform super-admins manage AthleteVault roles at `/platform-admin`. The
separate break-glass login works with any auth provider and ships with the
default credentials listed under [Default super admin](#default-super-admin).
Set `BREAK_GLASS_ENABLED=false` to turn it off.
The same console provisions distinct leagues, including their operator
organization, initial planning season, plan assignment, and first league
administrator.

Bench Notes can use the rules-based engine without an external provider. To
test provider generation, set the server-only key in `.env`:

```env
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-haiku-5-5
ANTHROPIC_TIMEOUT_MS=210000
```

Never place a real key in `.env.example` or commit `.env`.
The first request for a new structured-output schema can take longer while
Anthropic compiles and caches its grammar; later requests are normally faster.

### 2. Generate and trust development certificates

```bash
npm run certs:dev
```

Trust this generated CA on each development device:

```text
certs/dev/athletevault-dev-ca.crt
```

Certificate private keys remain under the ignored `certs/` directory.

### 3. Start the stack

```bash
docker compose up -d --build
```

Open:

```text
https://athletevault.local:3443
```

Or use an IP included in the generated certificate:

```text
https://YOUR_SERVER_IP:3443
```

Port `8080` provides an optional HTTP redirect. Next.js port `3000` is internal
to Docker, and PostgreSQL is bound only to host loopback.

### 4. Initialize seeded data

```bash
docker compose exec web npm run db:reset
docker compose exec web npm run db:seed
```

The login page exposes seeded coach, league-admin, team-management, and parent
identities for local workflow testing.

For an existing database, add the external-identity link table without
resetting data:

```bash
docker compose exec web npm run db:migrate:auth
```

## Common Commands

```bash
npm run typecheck
npm run lint
npm run build
npm run certs:dev
npm run db:migrate
npm run db:migrate:auth
npm run auth:generate-break-glass
npm run auth:grant-platform-admin -- owner@example.com
npm run auth:show-break-glass-qr
npm run db:backup
npm run db:verify-backup
npm run demo:reset
npm run stripe:bootstrap
```

Database reset and seed commands should normally run inside the web container:

```bash
docker compose exec web npm run db:reset
docker compose exec web npm run db:seed
```

Stop the stack:

```bash
docker compose down
```

Remove all local Docker database data:

```bash
docker compose down -v
```

That command is destructive. Create and verify a backup first if the data
matters.

## Backups

Create an atomic custom-format PostgreSQL backup:

```bash
npm run db:backup
```

Backups and SHA-256 manifests are written to the ignored `backups/` directory.
Retention defaults to 14 days and can be changed with
`BACKUP_RETENTION_DAYS`.

Verify the newest backup by restoring it into a disposable database:

```bash
npm run db:verify-backup
```

Pass a dump path to verify a specific backup:

```bash
npm run db:verify-backup -- backups/example.dump
```

## Health and Monitoring

Readiness endpoint:

```text
https://athletevault.local:3443/api/health
```

It checks database connectivity and required schema tables. Docker uses it for
the web-container healthcheck.

Client monitoring stores only a deduplicated source, sanitized digest, release,
count, and timestamps. It intentionally excludes routes, stack traces, message
text, form values, user IDs, and browser fingerprints.

## Privacy and AI Boundaries

- Authenticated team, roster, parent, and league pages are not cached by the service worker.
- External coaching prompts replace player names with request-scoped aliases.
- Provider output is validated locally for eligibility, distinct players, and practice duration.
- Provider failures use a recorded rules-based fallback.
- No minor data should be used for model training.
- The current guardian-consent scaffold is not a substitute for production COPPA verification.

## Status at Decommissioning

The product and monetization funnel were feature-complete for a trial run.
These items were still open before a public launch, in order:

1. Clerk production instance (new keys are a rebuild — the publishable key is a
   build arg) and Stripe live keys with live-mode products and webhook.
2. Attorney review of the consent method and the /privacy and /terms drafts.
3. Offsite backup replication (nightly dumps currently stay on the VPS disk;
   deferred during the trial run).

Shipped from this track: security pass round one (fail-closed auth, rate
limits, edge headers), entitlement & capacity enforcement (paid_through,
roster capacity by purchased block, grace-then-lock, renewal/add-block
checkout, notices cron), PDF scoresheets and pre-game summaries, and the
parent/coach timezone fix. Product queue alongside: homepage Bench Notes
elevation, full CSP.

## Deploying

`compose.prod.yml` runs the web app, Postgres 17, and a Caddy edge that
issues Let's Encrypt certificates automatically. Before using it:

1. Replace the `athletevault.net` hostnames in `ops/caddy/Caddyfile` and the
   `NEXT_ALLOWED_ORIGINS` default in `compose.prod.yml` with your own domain.
2. Create a server-side `.env` with fresh secrets, a strong `POSTGRES_PASSWORD`,
   and new break-glass credentials. Never deploy the default `changeme` login.
3. Deploy with `DEPLOY_HOST=user@your-server bash scripts/deploy-vps.sh`
   (`DEPLOY_KEY` and `DEPLOY_DEST` are optional).

The original deployment used key-only SSH, ufw limited to 22/80/443,
unattended upgrades, and nightly demo-reset and `pg_dump` crons with 14-day
retention.

## Project Notes

The seed world is generated by `scripts/demo-fixture.mjs` (the former static
mock-data JSON is retired).

The active application lives under `src/`; historical static mockups have been
moved out of the repository.

## License

Released under the [MIT License](LICENSE).
