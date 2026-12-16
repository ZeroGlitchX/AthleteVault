"use client";

import { useState } from "react";

type SubmitState =
  | { status: "idle" | "submitting" }
  | { status: "success"; player: string }
  | { status: "error"; message: string };

const inputClass =
  "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-vault-ink outline-none placeholder:text-slate-400 focus:border-vault-red focus:ring-2 focus:ring-vault-red/20";
const labelClass = "grid gap-1 text-xs font-black uppercase tracking-wide text-slate-500";

function emptyToNull(value: FormDataEntryValue | null): string | null {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

export function RegistrationEmbedForm({
  embedKey,
  leagueName
}: {
  embedKey: string;
  leagueName: string;
}) {
  const [state, setState] = useState<SubmitState>({ status: "idle" });

  if (state.status === "success") {
    return (
      <div className="rounded-panel border border-emerald-200 bg-emerald-50 p-5 text-center">
        <div className="text-lg font-black text-emerald-800">Registration submitted</div>
        <p className="mt-2 text-sm font-bold leading-6 text-emerald-900/80">
          Thanks — {state.player}&rsquo;s registration was sent to {leagueName}. The league
          will review placement and follow up by email. You can close this window.
        </p>
      </div>
    );
  }

  const submitting = state.status === "submitting";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const player = String(data.get("player_name") ?? "").trim();

    setState({ status: "submitting" });

    const payload = {
      key: embedKey,
      player_name: player,
      birthdate: String(data.get("birthdate") ?? ""),
      grade: emptyToNull(data.get("grade")),
      skill_level: emptyToNull(data.get("skill_level")),
      guardian_name: String(data.get("guardian_name") ?? "").trim(),
      guardian_email: String(data.get("guardian_email") ?? "").trim(),
      guardian_phone: emptyToNull(data.get("guardian_phone")),
      relationship_label: emptyToNull(data.get("relationship_label")),
      requested_teammate: emptyToNull(data.get("requested_teammate")),
      preferred_coach: emptyToNull(data.get("preferred_coach")),
      preferred_team: emptyToNull(data.get("preferred_team")),
      balancing_notes: emptyToNull(data.get("balancing_notes")),
      consent_agree: data.get("consent_agree") === "yes",
      consent_signer_name: String(data.get("consent_signer_name") ?? "").trim(),
      website: String(data.get("website") ?? "")
    };

    try {
      const response = await fetch("/api/registrations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        form.reset();
        setState({ status: "success", player });
        return;
      }

      let message = "Something went wrong. Please try again.";
      if (response.status === 410) message = "Registration for this season is closed.";
      else if (response.status === 404) message = "This registration link is not valid.";
      else if (response.status === 400) message = "Please check the form fields and try again.";
      try {
        const body = (await response.json()) as { error?: string };
        if (body?.error) message = body.error;
      } catch {
        // keep status-based message
      }
      setState({ status: "error", message });
    } catch {
      setState({ status: "error", message: "Network error. Please try again." });
    }
  }

  return (
    <form className="grid gap-5" onSubmit={handleSubmit}>
      <Fieldset title="Player">
        <label className={labelClass}>
          Player name
          <input className={inputClass} name="player_name" maxLength={120} required />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Date of birth
            <input className={inputClass} name="birthdate" type="date" required />
          </label>
          <label className={labelClass}>
            Grade
            <input className={inputClass} name="grade" maxLength={40} placeholder="e.g. 4" />
          </label>
        </div>
        <label className={labelClass}>
          Skill level
          <select className={inputClass} name="skill_level" defaultValue="">
            <option value="">Prefer not to say</option>
            <option value="beginner">Beginner</option>
            <option value="basic">Basic</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </label>
      </Fieldset>

      <Fieldset title="Parent / Guardian">
        <label className={labelClass}>
          Your name
          <input className={inputClass} name="guardian_name" maxLength={160} required />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Email
            <input className={inputClass} name="guardian_email" type="email" maxLength={254} required />
          </label>
          <label className={labelClass}>
            Phone
            <input className={inputClass} name="guardian_phone" type="tel" maxLength={40} />
          </label>
        </div>
        <label className={labelClass}>
          Relationship to player
          <select className={inputClass} name="relationship_label" defaultValue="Parent">
            <option value="Parent">Parent</option>
            <option value="Guardian">Guardian</option>
            <option value="Grandparent">Grandparent</option>
            <option value="Other">Other</option>
          </select>
        </label>
      </Fieldset>

      <Fieldset title="Requests (optional)">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Requested teammate
            <input className={inputClass} name="requested_teammate" maxLength={160} />
          </label>
          <label className={labelClass}>
            Preferred coach
            <input className={inputClass} name="preferred_coach" maxLength={160} />
          </label>
        </div>
        <label className={labelClass}>
          Preferred team
          <input className={inputClass} name="preferred_team" maxLength={160} />
        </label>
        <label className={labelClass}>
          Notes for the league
          <textarea
            className={`${inputClass} h-auto min-h-20 py-2`}
            name="balancing_notes"
            maxLength={1000}
            placeholder="Scheduling constraints, experience, anything the league should know."
          />
        </label>
      </Fieldset>

      <Fieldset title="Permission &amp; consent">
        <label className="flex items-start gap-3 text-sm font-bold leading-6 text-vault-ink">
          <input
            className="mt-1 h-4 w-4 shrink-0 accent-vault-red"
            name="consent_agree"
            type="checkbox"
            value="yes"
            required
          />
          <span>
            I am this player&rsquo;s parent or legal guardian and I agree to the league&rsquo;s
            participation waiver and terms on their behalf.
          </span>
        </label>
        <label className={labelClass}>
          Type your full legal name to sign
          <input className={inputClass} name="consent_signer_name" maxLength={160} required />
        </label>
      </Fieldset>

      {/* Honeypot: hidden from people, tempting to bots. */}
      <div aria-hidden="true" className="absolute left-[-9999px] top-[-9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.status === "error" ? (
        <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-bold text-vault-red" role="alert">
          {state.message}
        </p>
      ) : null}

      <button
        className="min-h-11 rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
        disabled={submitting}
        type="submit"
      >
        {submitting ? "Submitting…" : "Submit Registration"}
      </button>
    </form>
  );
}

function Fieldset({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4">
      <legend className="text-xs font-black uppercase tracking-wide text-vault-red">{title}</legend>
      {children}
    </fieldset>
  );
}
