"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  rotateSeasonRegistrationKey,
  setSeasonRegistrationWindow,
  type LeagueStructureState
} from "@/lib/actions/league-structure";
import type { LeagueOpsRegistrationWindow } from "@/lib/dashboard";

const initialState: LeagueStructureState = { status: "idle", message: "" };

export function RegistrationWindowControls({
  leagueId,
  windows
}: {
  leagueId: string;
  windows: LeagueOpsRegistrationWindow[];
}) {
  if (!windows.length) {
    return (
      <p className="text-sm font-bold text-slate-500">
        Create a season to open registration.
      </p>
    );
  }

  return (
    <div className="grid gap-3">
      {windows.map((entry) => (
        <WindowRow key={entry.seasonId} entry={entry} leagueId={leagueId} />
      ))}
    </div>
  );
}

function WindowRow({
  entry,
  leagueId
}: {
  entry: LeagueOpsRegistrationWindow;
  leagueId: string;
}) {
  const [toggleState, toggleAction] = useActionState(
    setSeasonRegistrationWindow,
    initialState
  );
  const [rotateState, rotateAction] = useActionState(
    rotateSeasonRegistrationKey,
    initialState
  );
  const message =
    toggleState.status !== "idle"
      ? toggleState
      : rotateState.status !== "idle"
        ? rotateState
        : null;
  const path = entry.embedKey ? `/register/${entry.embedKey}` : null;
  // A closed/archived season can't take registrations no matter what the window
  // boolean says (the intake API rejects both) — say so instead of offering a
  // toggle that couldn't work.
  const seasonShut = entry.status === "closed" || entry.status === "archived";

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-black">{entry.seasonName}</div>
          <div
            className={[
              "mt-0.5 text-xs font-black uppercase tracking-wide",
              !seasonShut && entry.open ? "text-emerald-600" : "text-slate-400"
            ].join(" ")}
          >
            {seasonShut
              ? "Season closed — registration disabled"
              : entry.open
                ? "Registration open"
                : "Registration closed"}
          </div>
          {seasonShut ? (
            <p className="mt-1 text-xs font-bold text-slate-500">
              Reopen the season under Structure to accept registrations again.
            </p>
          ) : null}
        </div>
        {!seasonShut ? (
          <form action={toggleAction}>
            <input name="leagueId" type="hidden" value={leagueId} />
            <input name="seasonId" type="hidden" value={entry.seasonId} />
            <input name="open" type="hidden" value={entry.open ? "false" : "true"} />
            <ToggleButton open={entry.open} />
          </form>
        ) : null}
      </div>

      {entry.open && path ? (
        <div className="mt-3 grid gap-2 border-t border-slate-200 pt-3">
          <div className="text-[10px] font-black uppercase tracking-wide text-slate-500">
            Embed link
          </div>
          <code className="block truncate rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600">
            {path}
          </code>
          <div className="flex flex-wrap gap-2">
            <CopyLinkButton path={path} />
            <form action={rotateAction}>
              <input name="leagueId" type="hidden" value={leagueId} />
              <input name="seasonId" type="hidden" value={entry.seasonId} />
              <RotateButton />
            </form>
          </div>
        </div>
      ) : null}

      {message ? (
        <p
          className={[
            "mt-2 text-xs font-bold",
            message.status === "success" ? "text-emerald-700" : "text-vault-red"
          ].join(" ")}
          role="status"
        >
          {message.message}
        </p>
      ) : null}
    </div>
  );
}

function ToggleButton({ open }: { open: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      className={[
        "min-h-9 shrink-0 whitespace-nowrap rounded-md px-3 text-xs font-black transition disabled:cursor-wait disabled:opacity-60",
        open
          ? "border border-slate-300 bg-white text-slate-700 hover:border-vault-red hover:text-vault-red"
          : "bg-vault-red text-white hover:bg-red-700"
      ].join(" ")}
      disabled={pending}
      type="submit"
    >
      {pending ? "Saving…" : open ? "Close" : "Open"}
    </button>
  );
}

function RotateButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-black text-slate-600 transition hover:border-vault-red hover:text-vault-red disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Rotating…" : "Rotate link"}
    </button>
  );
}

function CopyLinkButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      className="min-h-8 rounded-md bg-vault-night px-3 text-xs font-black text-white transition hover:bg-black"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(`${window.location.origin}${path}`);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          setCopied(false);
        }
      }}
      type="button"
    >
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}
