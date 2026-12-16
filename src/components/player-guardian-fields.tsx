"use client";

import { useState } from "react";
import type { GuardianOption } from "@/lib/dashboard";

export function PlayerGuardianFields({
  consentRecorded,
  guardianUserId,
  guardians
}: {
  consentRecorded: boolean;
  guardianUserId: string | null;
  guardians: GuardianOption[];
}) {
  const [selectedGuardianId, setSelectedGuardianId] = useState(guardianUserId ?? "");
  const [hasConsent, setHasConsent] = useState(Boolean(consentRecorded && guardianUserId));
  const canRecordConsent = Boolean(selectedGuardianId);

  return (
    <>
      <label className="grid gap-1 text-sm font-bold text-slate-600">
        Guardian
        <select
          className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
          name="guardianUserId"
          onChange={(event) => {
            const nextGuardianId = event.currentTarget.value;
            setSelectedGuardianId(nextGuardianId);

            if (!nextGuardianId) {
              setHasConsent(false);
            }
          }}
          value={selectedGuardianId}
        >
          <option value="">Not linked</option>
          {guardians.map((guardian) => (
            <option key={guardian.id} value={guardian.id}>
              {guardian.name}
              {guardian.isTeamParent ? " · team parent" : ""}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-3 rounded-panel border border-slate-200 bg-slate-50 p-4">
        <label
          className={[
            "flex items-start gap-3 text-sm font-bold",
            canRecordConsent ? "text-slate-600" : "text-slate-400"
          ].join(" ")}
        >
          <input
            checked={hasConsent}
            className="mt-1"
            disabled={!canRecordConsent}
            name="guardianConsentRecorded"
            onChange={(event) => setHasConsent(event.currentTarget.checked)}
            type="checkbox"
          />
          <span>
            Guardian consent recorded
            <span className="block text-xs font-bold text-slate-500">
              Consent requires a linked guardian and is cleared if unchecked.
            </span>
          </span>
        </label>
        {!canRecordConsent ? (
          <p className="rounded-md bg-white px-3 py-2 text-sm font-bold text-vault-red">
            Select a guardian before recording consent.
          </p>
        ) : null}
      </div>
    </>
  );
}
