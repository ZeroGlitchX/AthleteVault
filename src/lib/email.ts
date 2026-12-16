// Transactional email via Resend. Server-only (reads RESEND_API_KEY).
// Kept provider-agnostic at the call site: callers use sendEmail(); swapping
// providers means changing only this file.

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_FROM = "AthleteVault <noreply@athletevault.net>";

export function getAppBaseUrl(): string {
  return (process.env.APP_BASE_URL ?? "https://localhost:3443").replace(/\/+$/, "");
}

export type SendEmailResult = {
  ok: boolean;
  error?: string;
  skipped?: boolean;
  providerMessageId?: string;
};

// Fixture/demo data uses reserved or placeholder domains; sending to them
// would only bounce and hurt sender reputation. resend.dev stays allowed —
// it's Resend's own test inbox.
function isTestRecipient(email: string) {
  return /@(example\.(com|org|net)|.*\.local|.*\.invalid|.*\.test)$/i.test(email.trim());
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;

  if (isTestRecipient(opts.to)) {
    return { ok: false, skipped: true, error: "skipped_test_recipient" };
  }

  if (!apiKey) {
    console.error("RESEND_API_KEY is not configured; email not sent.");
    return { ok: false, error: "email_not_configured" };
  }

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || DEFAULT_FROM,
        to: [opts.to],
        subject: opts.subject,
        html: opts.html,
        ...(opts.text ? { text: opts.text } : {})
      }),
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(`Resend send failed (${response.status})`, detail.slice(0, 300));
      return { ok: false, error: `resend_${response.status}` };
    }

    const payload = (await response.json().catch(() => null)) as { id?: string } | null;
    return { ok: true, providerMessageId: payload?.id };
  } catch (error) {
    console.error("Resend send error", error);
    return { ok: false, error: "send_exception" };
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Claim-invite email for a newly-rostered player's guardian.
export function buildParentClaimEmail(opts: {
  playerName: string;
  teamName: string;
  claimUrl: string;
}): { subject: string; html: string; text: string } {
  const player = escapeHtml(opts.playerName);
  const team = escapeHtml(opts.teamName);
  const url = escapeHtml(opts.claimUrl);
  const subject = `Claim parent access for ${opts.playerName} — ${opts.teamName}`;
  const html = `
  <div style="font-family:ui-sans-serif,system-ui,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;color:#111318">
    <h1 style="font-size:20px;margin:0 0 8px">Parent access for ${player}</h1>
    <p style="font-size:14px;line-height:1.6;color:#475569">
      ${player} has been added to the <strong>${team}</strong> roster. Use the button
      below to set up or sign in to your parent account and confirm your access. The
      link is tied to this email address and expires in 7 days.
    </p>
    <p style="margin:24px 0">
      <a href="${url}" style="background:#d71920;color:#fff;font-weight:800;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px;display:inline-block">
        Claim parent access
      </a>
    </p>
    <p style="font-size:12px;line-height:1.6;color:#94a3b8">
      If the button doesn't work, paste this link into your browser:<br/>${url}
    </p>
    <p style="font-size:12px;line-height:1.6;color:#94a3b8">
      If you weren't expecting this, you can ignore the email — no access is granted
      until you sign in and accept.
    </p>
  </div>`;
  const text = `${opts.playerName} has been added to the ${opts.teamName} roster.\n\nClaim parent access (link expires in 7 days):\n${opts.claimUrl}\n\nNo access is granted until you sign in and accept.`;
  return { subject, html, text };
}

// Announcement fan-out email: plain text from the coach/league rendered safely.
export function buildAnnouncementEmail(opts: {
  scopeName: string;
  title: string;
  body: string;
}): { subject: string; html: string; text: string } {
  const scope = escapeHtml(opts.scopeName);
  const title = escapeHtml(opts.title);
  const body = escapeHtml(opts.body).replace(/\n/g, "<br/>");
  const subject = `${opts.scopeName}: ${opts.title}`;
  const html = `
  <div style="font-family:ui-sans-serif,system-ui,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;color:#111318">
    <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:#d71920">${scope}</div>
    <h1 style="font-size:20px;margin:8px 0 12px">${title}</h1>
    <p style="font-size:14px;line-height:1.7;color:#334155">${body}</p>
    <p style="font-size:12px;line-height:1.6;color:#94a3b8;margin-top:24px">
      You are receiving this because you have parent or team access in AthleteVault.
    </p>
  </div>`;
  const text = `${opts.scopeName}: ${opts.title}\n\n${opts.body}`;
  return { subject, html, text };
}

// Staff invite email with the secure accept link.
export function buildStaffInviteEmail(opts: {
  teamName: string;
  roleLabel: string;
  inviteUrl: string;
}): { subject: string; html: string; text: string } {
  const team = escapeHtml(opts.teamName);
  const role = escapeHtml(opts.roleLabel);
  const url = escapeHtml(opts.inviteUrl);
  const subject = `You're invited to join ${opts.teamName} as ${opts.roleLabel}`;
  const html = `
  <div style="font-family:ui-sans-serif,system-ui,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;color:#111318">
    <h1 style="font-size:20px;margin:0 0 8px">Join ${team}</h1>
    <p style="font-size:14px;line-height:1.6;color:#475569">
      You've been invited to join <strong>${team}</strong> on AthleteVault as
      <strong>${role}</strong>. Accept below — you'll sign in (or create an account)
      with this email address. The invitation expires in 14 days.
    </p>
    <p style="margin:24px 0">
      <a href="${url}" style="background:#d71920;color:#fff;font-weight:800;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px;display:inline-block">
        Accept invitation
      </a>
    </p>
    <p style="font-size:12px;line-height:1.6;color:#94a3b8">
      If the button doesn't work, paste this link into your browser:<br/>${url}
    </p>
  </div>`;
  const text = `You've been invited to join ${opts.teamName} on AthleteVault as ${opts.roleLabel}.\n\nAccept (expires in 14 days):\n${opts.inviteUrl}`;
  return { subject, html, text };
}

// Heads-up to league admins when a coach application arrives.
export function buildCoachApplicationNoticeEmail(opts: {
  leagueName: string;
  applicantName: string;
  reviewUrl: string;
}): { subject: string; html: string; text: string } {
  const league = escapeHtml(opts.leagueName);
  const applicant = escapeHtml(opts.applicantName);
  const url = escapeHtml(opts.reviewUrl);
  const subject = `New coach application for ${opts.leagueName}`;
  const html = `
  <div style="font-family:ui-sans-serif,system-ui,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;color:#111318">
    <h1 style="font-size:20px;margin:0 0 8px">New coach application</h1>
    <p style="font-size:14px;line-height:1.6;color:#475569">
      <strong>${applicant}</strong> applied to coach in <strong>${league}</strong>.
      The background check is pending — review the application in League Ops.
    </p>
    <p style="margin:24px 0">
      <a href="${url}" style="background:#111318;color:#fff;font-weight:800;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px;display:inline-block">
        Review application
      </a>
    </p>
  </div>`;
  const text = `${opts.applicantName} applied to coach in ${opts.leagueName}. Review: ${opts.reviewUrl}`;
  return { subject, html, text };
}

export function buildLeagueProvisionedEmail(opts: {
  leagueName: string;
  adminUrl: string;
}): { subject: string; html: string; text: string } {
  const league = escapeHtml(opts.leagueName);
  const url = escapeHtml(opts.adminUrl);
  const subject = `${opts.leagueName} is ready on AthleteVault`;
  const html = `
  <div style="font-family:ui-sans-serif,system-ui,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;color:#111318">
    <h1 style="font-size:20px;margin:0 0 8px">Your league is ready</h1>
    <p style="font-size:14px;line-height:1.6;color:#475569">
      Payment received — <strong>${league}</strong> is live and you're its
      league administrator. We'll reach out within one business day to build
      your first season together: divisions, teams, registration, and your
      public league site.
    </p>
    <p style="margin:24px 0">
      <a href="${url}" style="background:#bb171e;color:#fff;font-weight:800;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px;display:inline-block">
        Open League Ops
      </a>
    </p>
    <p style="font-size:12px;line-height:1.6;color:#94a3b8">
      Want a head start? You can create seasons, divisions, and teams yourself
      any time from League Ops.
    </p>
  </div>`;
  const text = `Payment received — ${opts.leagueName} is live on AthleteVault and you're its league administrator. Open League Ops: ${opts.adminUrl}. We'll reach out within one business day to build your first season together.`;
  return { subject, html, text };
}

export function buildLeaguePurchaseNoticeEmail(opts: {
  leagueName: string;
  purchaserName: string;
  purchaserEmail: string;
  amountLabel: string;
}): { subject: string; html: string; text: string } {
  const league = escapeHtml(opts.leagueName);
  const purchaser = escapeHtml(opts.purchaserName);
  const email = escapeHtml(opts.purchaserEmail);
  const amount = escapeHtml(opts.amountLabel);
  const subject = `New league purchased: ${opts.leagueName}`;
  const html = `
  <div style="font-family:ui-sans-serif,system-ui,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;color:#111318">
    <h1 style="font-size:20px;margin:0 0 8px">New league purchased</h1>
    <p style="font-size:14px;line-height:1.6;color:#475569">
      <strong>${purchaser}</strong> (${email}) paid ${amount} and
      <strong>${league}</strong> was provisioned. Schedule their white-glove
      onboarding within one business day.
    </p>
  </div>`;
  const text = `${opts.purchaserName} (${opts.purchaserEmail}) paid ${opts.amountLabel} and ${opts.leagueName} was provisioned. Schedule their onboarding within one business day.`;
  return { subject, html, text };
}
