"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  submitCoachApplication,
  type CoachApplicationState
} from "@/lib/actions/coach-application";

const initialState: CoachApplicationState = { status: "idle", message: "" };

export function CoachApplicationForm({
  slug,
  leagueName
}: {
  slug: string;
  leagueName: string;
}) {
  const [state, action] = useActionState(submitCoachApplication, initialState);

  if (state.status === "success") {
    return (
      <div className="rounded-panel border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="text-xs font-black uppercase tracking-wide text-emerald-700">
          Application received
        </div>
        <h2 className="mt-2 text-2xl font-black text-vault-ink">
          One step left — your background check
        </h2>
        <p className="mt-3 text-sm font-bold leading-6 text-slate-600">
          Thanks for applying to coach with {leagueName}. Every coach completes a background
          check before being placed with a team. We&rsquo;ve started one with{" "}
          <span className="text-vault-ink">{state.provider?.name}</span>.
        </p>
        {state.reference ? (
          <div className="mt-4 inline-flex items-center gap-2 rounded-md bg-slate-100 px-3 py-2 text-xs font-black text-slate-600">
            Reference
            <span className="rounded bg-white px-2 py-0.5 font-mono tracking-tight text-slate-800">
              {state.reference}
            </span>
          </div>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-3">
          {state.provider?.url ? (
            <a
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-red px-6 text-sm font-black text-white shadow-[0_14px_30px_rgba(187,23,30,.28)] transition hover:bg-red-700"
              href={state.provider.url}
              rel="noreferrer"
              target="_blank"
            >
              Start Background Check ↗
            </a>
          ) : null}
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-200 bg-white px-6 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            href={`/l/${slug}`}
          >
            Back to {leagueName}
          </Link>
        </div>
        <p className="mt-4 text-xs font-bold leading-5 text-slate-400">
          A league administrator will review your application once your check clears.
          You&rsquo;ll receive an email if you&rsquo;re approved to coach.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-4 rounded-panel border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <input name="slug" type="hidden" value={slug} />

      <Field label="Full name" required>
        <input
          className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-vault-ink placeholder:text-slate-400 focus:border-vault-red focus:outline-none"
          maxLength={120}
          name="fullName"
          placeholder="Jordan Rivera"
          required
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email" required>
          <input
            className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-vault-ink placeholder:text-slate-400 focus:border-vault-red focus:outline-none"
            maxLength={200}
            name="email"
            placeholder="you@example.com"
            required
            type="email"
          />
        </Field>
        <Field label="Phone">
          <input
            className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-vault-ink placeholder:text-slate-400 focus:border-vault-red focus:outline-none"
            maxLength={40}
            name="phone"
            placeholder="Optional"
            type="tel"
          />
        </Field>
      </div>

      <Field label="Coaching experience">
        <textarea
          className="min-h-28 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium leading-6 text-vault-ink placeholder:text-slate-400 focus:border-vault-red focus:outline-none"
          maxLength={2000}
          name="experience"
          placeholder="Teams you've coached, age groups, certifications, and why you'd like to coach — optional but helpful."
        />
      </Field>

      <label className="flex items-start gap-3 rounded-md border border-slate-200 bg-slate-50 p-3">
        <input className="mt-0.5 h-5 w-5 shrink-0 accent-vault-red" name="consent" required type="checkbox" />
        <span className="text-sm font-bold leading-6 text-slate-600">
          I consent to a criminal background check and understand it must be completed and
          cleared before I can be placed with a team.
        </span>
      </label>

      {state.status === "error" ? (
        <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-bold text-vault-red" role="status">
          {state.message}
        </p>
      ) : null}

      <SubmitButton />
      <p className="text-xs font-bold leading-5 text-slate-400">
        By applying you agree to be contacted about coaching with {leagueName}.
      </p>
    </form>
  );
}

function Field({
  label,
  required,
  children
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs font-black uppercase tracking-wide text-slate-500">
        {label}
        {required ? <span className="text-vault-red"> *</span> : null}
      </span>
      {children}
    </label>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-red px-6 text-sm font-black text-white shadow-[0_14px_30px_rgba(187,23,30,.28)] transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Submitting..." : "Submit Application"}
    </button>
  );
}
