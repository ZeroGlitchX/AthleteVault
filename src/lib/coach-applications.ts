import { query } from "./db";
import { userCanManageLeague } from "./dashboard";

export type CoachApplicationRecord = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  experience: string | null;
  status: "background_check_pending" | "approved" | "rejected";
  backgroundCheckProvider: string | null;
  backgroundCheckReference: string | null;
  backgroundCheckResult: "pending" | "clear" | "consider";
  submittedAt: string;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
};

export type CoachApplicationsReview = {
  league: { id: string; name: string } | null;
  canManage: boolean;
  applications: CoachApplicationRecord[];
  pendingCount: number;
};

type CoachApplicationRow = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  experience: string | null;
  status: CoachApplicationRecord["status"];
  background_check_provider: string | null;
  background_check_reference: string | null;
  background_check_result: CoachApplicationRecord["backgroundCheckResult"];
  submitted_at: string;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  review_note: string | null;
};

export async function getCoachApplicationsForReview(
  userId: string,
  leagueId: string
): Promise<CoachApplicationsReview> {
  const leagueResult = await query<{ id: string; name: string }>(
    "select id, name from leagues where id = $1",
    [leagueId]
  );
  const league = leagueResult.rows[0] ?? null;
  if (!league) {
    return { league: null, canManage: false, applications: [], pendingCount: 0 };
  }

  const canManage = await userCanManageLeague(userId, leagueId);
  if (!canManage) {
    return { league, canManage: false, applications: [], pendingCount: 0 };
  }

  const result = await query<CoachApplicationRow>(
    `
    select
      ca.id::text as id,
      ca.full_name,
      ca.email,
      ca.phone,
      ca.experience,
      ca.status,
      ca.background_check_provider,
      ca.background_check_reference,
      ca.background_check_result,
      ca.submitted_at::text as submitted_at,
      reviewer.name as reviewed_by_name,
      ca.reviewed_at::text as reviewed_at,
      ca.review_note
    from coach_applications ca
    left join users reviewer on reviewer.id = ca.reviewed_by_user_id
    where ca.league_id = $1
    order by
      case ca.status when 'background_check_pending' then 0 when 'approved' then 1 else 2 end,
      ca.submitted_at desc
    `,
    [leagueId]
  );

  const applications: CoachApplicationRecord[] = result.rows.map((row) => ({
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    experience: row.experience,
    status: row.status,
    backgroundCheckProvider: row.background_check_provider,
    backgroundCheckReference: row.background_check_reference,
    backgroundCheckResult: row.background_check_result,
    submittedAt: row.submitted_at,
    reviewedByName: row.reviewed_by_name,
    reviewedAt: row.reviewed_at,
    reviewNote: row.review_note
  }));

  return {
    league,
    canManage: true,
    applications,
    pendingCount: applications.filter((a) => a.status === "background_check_pending").length
  };
}
