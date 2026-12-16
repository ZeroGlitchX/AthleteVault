"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { buildCoachApplicationNoticeEmail, getAppBaseUrl, sendEmail } from "@/lib/email";
import { getCurrentUser } from "@/lib/current-user";
import { userCanManageLeague } from "@/lib/dashboard";
import { resolveLeagueIdBySlug } from "@/lib/public-league";

export type CoachApplicationState = {
  status: "idle" | "success" | "error";
  message: string;
  provider?: { name: string; url: string };
  reference?: string;
};

// The background-check vendor is configurable so a real integration (Checkr,
// Sterling Volunteers, NCSI, ...) can drop in without touching this flow.
function providerConfig() {
  return {
    name: process.env.BACKGROUND_CHECK_PROVIDER ?? "Sterling Volunteers",
    url: process.env.BACKGROUND_CHECK_URL ?? "https://www.sterlingvolunteers.com"
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function submitCoachApplication(
  _prev: CoachApplicationState,
  formData: FormData
): Promise<CoachApplicationState> {
  const slug = String(formData.get("slug") ?? "").trim();
  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const experience = String(formData.get("experience") ?? "").trim();
  const consent = formData.get("consent") === "on";

  if (!slug) {
    return { status: "error", message: "Missing league." };
  }
  if (fullName.length < 2 || fullName.length > 120) {
    return { status: "error", message: "Please enter your full name." };
  }
  if (!EMAIL_RE.test(email) || email.length > 200) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  if (phone.length > 40 || experience.length > 2000) {
    return { status: "error", message: "One of your entries is too long." };
  }
  if (!consent) {
    return {
      status: "error",
      message: "You must consent to a background check to apply."
    };
  }

  const leagueId = await resolveLeagueIdBySlug(slug);
  if (!leagueId) {
    return { status: "error", message: "That league could not be found." };
  }

  // Public unauthenticated write: same posture as registration intake — per-IP
  // and per-league fixed windows, failing open if the limiter itself errors.
  try {
    const headerStore = await headers();
    const forwarded = headerStore.get("x-forwarded-for");
    const clientIp =
      forwarded?.split(",")[0]?.trim() || headerStore.get("x-real-ip")?.trim() || "unknown";
    const [ipLimit, leagueLimit] = await Promise.all([
      checkRateLimit(`coach-app:ip:${clientIp}`, 5, 60),
      checkRateLimit(`coach-app:league:${leagueId}`, 20, 60)
    ]);
    if (!ipLimit.allowed || !leagueLimit.allowed) {
      return {
        status: "error",
        message: "Too many applications right now — please wait a minute and try again."
      };
    }
  } catch (error) {
    console.error("coach application rate limiter unavailable", error);
  }

  const provider = providerConfig();
  const reference = `BGC-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 7)
    .toUpperCase()}`;

  await query(
    `
    insert into coach_applications (
      league_id, full_name, email, phone, experience,
      status, background_check_provider, background_check_reference,
      background_check_result, consent_background_check
    ) values ($1, $2, $3, $4, $5, 'background_check_pending', $6, $7, 'pending', true)
    `,
    [leagueId, fullName, email, phone || null, experience || null, provider.name, reference]
  );

  // Best-effort heads-up to the league's admins; the application stands
  // regardless of email delivery.
  const adminResult = await query<{ email: string }>(
    `
    select distinct u.email
    from memberships m
    join users u on u.id = m.user_id
    where m.scope_type = 'league'
      and m.scope_id = $1
      and m.role = 'league_admin'
      and not u.is_minor
    `,
    [leagueId]
  );
  const leagueNameResult = await query<{ name: string }>(
    "select name from leagues where id = $1",
    [leagueId]
  );
  const notice = buildCoachApplicationNoticeEmail({
    leagueName: leagueNameResult.rows[0]?.name ?? "your league",
    applicantName: fullName,
    reviewUrl: `${getAppBaseUrl()}/leagues/${leagueId}/coach-applications`
  });
  for (const admin of adminResult.rows) {
    await sendEmail({
      to: admin.email,
      subject: notice.subject,
      html: notice.html,
      text: notice.text
    });
  }

  return {
    status: "success",
    message: "Application received.",
    provider,
    reference
  };
}

// League-admin review of a coach application. Gated to users who can manage the
// application's league; approves or rejects and stamps the reviewer.
export async function reviewCoachApplication(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const applicationId = String(formData.get("applicationId") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim();

  if (!applicationId || (decision !== "approved" && decision !== "rejected")) {
    return;
  }

  const appResult = await query<{ league_id: string }>(
    "select league_id from coach_applications where id = $1",
    [applicationId]
  );
  const leagueId = appResult.rows[0]?.league_id;
  if (!leagueId || !(await userCanManageLeague(currentUser.id, leagueId))) {
    return;
  }

  await query(
    `
    update coach_applications
    set status = $2,
        reviewed_by_user_id = $3,
        reviewed_at = now()
    where id = $1
    `,
    [applicationId, decision, currentUser.id]
  );

  revalidatePath(`/leagues/${leagueId}/coach-applications`);
}
