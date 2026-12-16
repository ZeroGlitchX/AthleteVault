import Link from "next/link";
import { AccountActions } from "@/components/account-actions";
import { AppHeaderBrand } from "@/components/app-header-brand";
import { reviewCoachApplication } from "@/lib/actions/coach-application";
import { APP_TIME_ZONE } from "@/lib/datetime";
import type {
  CoachApplicationRecord,
  CoachApplicationsReview
} from "@/lib/coach-applications";

export function CoachApplicationsReviewView({
  data,
  leagueId
}: {
  data: CoachApplicationsReview & { league: NonNullable<CoachApplicationsReview["league"]> };
  leagueId: string;
}) {
  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[data.league.name]} workspace="League Ops" />
          <AccountActions context="Coach Applications" />
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <Link
          className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wide text-slate-500 transition hover:text-vault-red"
          href={`/leagues/${leagueId}/admin`}
        >
          <span aria-hidden="true">←</span> Back to League Ops
        </Link>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-black uppercase tracking-wide text-vault-red">
              Coach applications
            </div>
            <h1 className="mt-1 text-2xl font-black text-vault-ink sm:text-3xl">
              {data.league.name}
            </h1>
          </div>
          <div className="rounded-md bg-vault-night px-3 py-2 text-xs font-black uppercase tracking-wide text-white">
            {data.pendingCount} pending review
          </div>
        </div>

        {data.applications.length ? (
          <div className="mt-5 grid gap-3">
            {data.applications.map((application) => (
              <ApplicationCard key={application.id} application={application} />
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-panel border border-slate-200 bg-white p-6 text-sm font-bold text-slate-500 shadow-sm">
            No coach applications yet. They&rsquo;ll appear here as coaches apply from the
            league site.
          </p>
        )}
      </section>
    </main>
  );
}

function ApplicationCard({ application }: { application: CoachApplicationRecord }) {
  const status = statusMeta(application.status);

  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-black text-vault-ink">{application.fullName}</h2>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide ${status.className}`}
            >
              {status.label}
            </span>
          </div>
          <div className="mt-1 text-sm font-bold text-slate-500">
            <a className="hover:text-vault-red" href={`mailto:${application.email}`}>
              {application.email}
            </a>
            {application.phone ? ` · ${application.phone}` : ""}
          </div>
          <div className="mt-0.5 text-xs font-bold text-slate-400">
            Applied {formatDateTime(application.submittedAt)}
          </div>
        </div>
      </div>

      {application.experience ? (
        <p className="mt-3 rounded-md border border-slate-100 bg-slate-50 p-3 text-sm font-medium leading-6 text-slate-600">
          {application.experience}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-500">
        <span className="rounded-full bg-slate-100 px-2.5 py-1">
          Background check: {application.backgroundCheckProvider ?? "—"}
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 uppercase tracking-wide">
          {application.backgroundCheckResult}
        </span>
        {application.backgroundCheckReference ? (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono tracking-tight">
            {application.backgroundCheckReference}
          </span>
        ) : null}
      </div>

      {application.status === "background_check_pending" ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <form action={reviewCoachApplication}>
            <input name="applicationId" type="hidden" value={application.id} />
            <input name="decision" type="hidden" value="approved" />
            <button
              className="inline-flex min-h-10 items-center justify-center rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700"
              type="submit"
            >
              Approve
            </button>
          </form>
          <form action={reviewCoachApplication}>
            <input name="applicationId" type="hidden" value={application.id} />
            <input name="decision" type="hidden" value="rejected" />
            <button
              className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:border-vault-red hover:text-vault-red"
              type="submit"
            >
              Reject
            </button>
          </form>
        </div>
      ) : (
        <div className="mt-4 text-xs font-bold text-slate-400">
          {application.status === "approved" ? "Approved" : "Rejected"}
          {application.reviewedByName ? ` by ${application.reviewedByName}` : ""}
          {application.reviewedAt ? ` · ${formatDateTime(application.reviewedAt)}` : ""}
        </div>
      )}
    </article>
  );
}

function statusMeta(status: CoachApplicationRecord["status"]) {
  switch (status) {
    case "approved":
      return { label: "Approved", className: "bg-emerald-100 text-emerald-700" };
    case "rejected":
      return { label: "Rejected", className: "bg-slate-200 text-slate-600" };
    default:
      return { label: "Background check pending", className: "bg-amber-100 text-amber-700" };
  }
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}
