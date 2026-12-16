"use client";

import { useActionState, useState } from "react";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { useFormStatus } from "react-dom";
import {
  savePracticePlan,
  type CoachingSelectionState
} from "@/lib/actions/coaching-selections";
import type {
  DashboardCoachingSelection,
  DashboardPracticeDrill
} from "@/lib/dashboard";

const initialState: CoachingSelectionState = {
  status: "idle",
  message: ""
};

type EditablePracticeDrill = DashboardPracticeDrill & {
  editorId: string;
};

type PracticePlanProps = {
  canManage: boolean;
  drills: DashboardPracticeDrill[];
  gameId: string | null;
  savedSelection: DashboardCoachingSelection;
  teamId: string;
};

export function PracticePlan(props: PracticePlanProps) {
  const startingPlan = props.savedSelection.savedPracticePlan.length
    ? props.savedSelection.savedPracticePlan
    : props.drills;
  const editorKey = [
    props.gameId ?? "no-game",
    props.savedSelection.practiceSavedAt ?? "unsaved",
    JSON.stringify(startingPlan)
  ].join(":");

  return (
    <PracticePlanEditor
      {...props}
      key={editorKey}
      startingPlan={startingPlan}
    />
  );
}

function PracticePlanEditor({
  canManage,
  drills,
  gameId,
  savedSelection,
  startingPlan,
  teamId
}: PracticePlanProps & { startingPlan: DashboardPracticeDrill[] }) {
  const [state, action] = useActionState(savePracticePlan, initialState);
  const [draft, setDraft] = useState(() => createEditablePlan(startingPlan));

  if (!drills.length) {
    return (
      <div className="rounded-panel border border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-500">
        Practice recommendations are disabled for this team.
      </div>
    );
  }

  const editable = canManage && Boolean(gameId);
  const currentPlan = stripEditorIds(draft);
  const totalMinutes = currentPlan.reduce(
    (total, drill) => total + drill.minutes,
    0
  );
  const validationMessage = validatePracticePlan(currentPlan);
  const saved = plansMatch(currentPlan, savedSelection.savedPracticePlan);
  const generated = plansMatch(currentPlan, drills);

  return (
    <>
      <div>
        {editable
          ? draft.map((drill, index) => (
              <EditablePracticeDrill
                canMoveDown={index < draft.length - 1}
                canMoveUp={index > 0}
                canRemove={draft.length > 1}
                drill={drill}
                index={index}
                key={drill.editorId}
                moveDrill={(direction) =>
                  setDraft((current) => moveDrill(current, index, direction))
                }
                removeDrill={() =>
                  setDraft((current) => removeDrill(current, index))
                }
                updateDrill={(field, value) =>
                  setDraft((current) =>
                    updateDrill(current, index, field, value)
                  )
                }
              />
            ))
          : currentPlan.map((drill, index) => (
              <PracticeDrill key={`${index}-${drill.title}`} drill={drill} />
            ))}
      </div>

      {gameId ? (
        <form
          action={action}
          className="mt-4 rounded-panel border border-slate-200 bg-slate-50 p-4"
        >
          <input name="teamId" type="hidden" value={teamId} />
          <input name="gameId" type="hidden" value={gameId} />
          <input
            name="practicePlan"
            type="hidden"
            value={JSON.stringify(currentPlan)}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-black">
                {saved
                  ? "This practice plan is saved"
                  : `${totalMinutes}-minute plan`}
              </div>
              <div className="mt-1 text-xs font-bold text-slate-500">
                {savedSelection.practiceSavedAt
                  ? `Last saved ${formatDateTime(savedSelection.practiceSavedAt)}`
                  : "Edit the recommendation, then save the plan you intend to run."}
              </div>
            </div>
            {editable ? (
              <div className="grid w-full gap-2 sm:w-auto">
                <button
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-black text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={draft.length >= 10}
                  onClick={() => setDraft((current) => addDrill(current))}
                  type="button"
                >
                  <span aria-hidden="true" className="text-lg leading-none text-vault-red">
                    +
                  </span>
                  <span>Add Activity</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    className="min-h-10 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2 text-sm font-black text-slate-700 transition hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={generated}
                    onClick={() => setDraft(createEditablePlan(drills))}
                    type="button"
                  >
                    Reset to Generated
                  </button>
                  <SavePracticeButton
                    disabled={Boolean(validationMessage)}
                    saved={saved}
                  />
                </div>
              </div>
            ) : null}
          </div>
          {validationMessage ? (
            <div className="mt-3 text-sm font-bold text-vault-red" role="alert">
              {validationMessage}
            </div>
          ) : (
            <div className="mt-3 text-xs font-bold text-emerald-700">
              Total duration is within the 60–90 minute practice window.
            </div>
          )}
          {state.message ? (
            <div
              className={[
                "mt-3 text-sm font-bold",
                state.status === "success" ? "text-emerald-700" : "text-vault-red"
              ].join(" ")}
              role="status"
            >
              {state.message}
            </div>
          ) : null}
        </form>
      ) : null}
    </>
  );
}

function EditablePracticeDrill({
  canMoveDown,
  canMoveUp,
  canRemove,
  drill,
  index,
  moveDrill,
  removeDrill,
  updateDrill
}: {
  canMoveDown: boolean;
  canMoveUp: boolean;
  canRemove: boolean;
  drill: EditablePracticeDrill;
  index: number;
  moveDrill: (direction: -1 | 1) => void;
  removeDrill: () => void;
  updateDrill: (
    field: keyof DashboardPracticeDrill,
    value: string | number
  ) => void;
}) {
  return (
    <fieldset className="border-b border-slate-200 py-4 last:border-b-0">
      <legend className="sr-only">Practice block {index + 1}</legend>
      <div className="grid gap-3 sm:grid-cols-[92px_1fr_auto] sm:items-start">
        <label className="text-xs font-black uppercase tracking-wide text-slate-500">
          Minutes
          <input
            className="mt-1 min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-base font-black text-slate-900 outline-none transition focus:border-vault-red focus:ring-2 focus:ring-red-100"
            inputMode="numeric"
            max={60}
            min={5}
            onChange={(event) =>
              updateDrill("minutes", Number(event.target.value))
            }
            required
            type="number"
            value={drill.minutes}
          />
        </label>
        <div className="grid gap-3">
          <label className="text-xs font-black uppercase tracking-wide text-slate-500">
            Drill name
            <input
              className="mt-1 min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900 outline-none transition focus:border-vault-red focus:ring-2 focus:ring-red-100"
              maxLength={100}
              onChange={(event) => updateDrill("title", event.target.value)}
              required
              type="text"
              value={drill.title}
            />
          </label>
          <label className="text-xs font-black uppercase tracking-wide text-slate-500">
            Description
            <textarea
              className="mt-1 min-h-24 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium leading-5 text-slate-700 outline-none transition focus:border-vault-red focus:ring-2 focus:ring-red-100"
              maxLength={400}
              onChange={(event) => updateDrill("body", event.target.value)}
              required
              value={drill.body}
            />
          </label>
        </div>
        <div className="flex gap-2 sm:flex-col">
          <MoveButton
            disabled={!canMoveUp}
            label={`Move ${drill.title || `block ${index + 1}`} earlier`}
            onClick={() => moveDrill(-1)}
          >
            ↑
          </MoveButton>
          <MoveButton
            disabled={!canMoveDown}
            label={`Move ${drill.title || `block ${index + 1}`} later`}
            onClick={() => moveDrill(1)}
          >
            ↓
          </MoveButton>
          <DeleteBlockButton
            disabled={!canRemove}
            label={`Delete ${drill.title || `block ${index + 1}`}`}
            onClick={removeDrill}
          />
        </div>
      </div>
    </fieldset>
  );
}

function MoveButton({
  children,
  disabled,
  label,
  onClick
}: {
  children: string;
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      className="grid min-h-11 min-w-11 place-items-center rounded-md border border-slate-300 bg-white text-lg font-black text-slate-700 transition hover:border-vault-red hover:text-vault-red disabled:cursor-not-allowed disabled:opacity-35"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}

function DeleteBlockButton({
  disabled,
  label,
  onClick
}: {
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      className="grid min-h-11 min-w-11 place-items-center rounded-md border border-red-200 bg-white text-lg font-black text-vault-red transition hover:border-vault-red hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-35"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      ×
    </button>
  );
}

function PracticeDrill({ drill }: { drill: DashboardPracticeDrill }) {
  return (
    <div className="grid grid-cols-[48px_1fr] items-center gap-3 border-b border-slate-200 py-3 last:border-b-0">
      <div className="grid h-11 place-items-center rounded-panel bg-red-50 text-sm font-black text-vault-red">
        {drill.minutes}
      </div>
      <div>
        <strong className="block text-sm font-black">{drill.title}</strong>
        <span className="mt-1 block text-sm leading-5 text-slate-500">
          {drill.body}
        </span>
      </div>
    </div>
  );
}

function SavePracticeButton({
  disabled,
  saved
}: {
  disabled: boolean;
  saved: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 whitespace-nowrap rounded-md bg-vault-red px-2 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
      disabled={pending || disabled}
      type="submit"
    >
      {pending ? "Saving..." : saved ? "Save Again" : "Save Practice Plan"}
    </button>
  );
}

function plansMatch(
  current: DashboardPracticeDrill[],
  saved: DashboardPracticeDrill[]
) {
  return JSON.stringify(current) === JSON.stringify(saved);
}

function createEditablePlan(
  drills: DashboardPracticeDrill[]
): EditablePracticeDrill[] {
  return drills.map((drill, index) => ({
    ...drill,
    editorId: `practice-block-${index}`
  }));
}

function stripEditorIds(
  drills: EditablePracticeDrill[]
): DashboardPracticeDrill[] {
  return drills.map(({ body, minutes, title }) => ({
    body,
    minutes,
    title
  }));
}

function updateDrill(
  drills: EditablePracticeDrill[],
  index: number,
  field: keyof DashboardPracticeDrill,
  value: string | number
) {
  return drills.map((drill, drillIndex) =>
    drillIndex === index ? { ...drill, [field]: value } : drill
  );
}

function moveDrill(
  drills: EditablePracticeDrill[],
  index: number,
  direction: -1 | 1
) {
  const targetIndex = index + direction;

  if (targetIndex < 0 || targetIndex >= drills.length) {
    return drills;
  }

  const reordered = [...drills];
  [reordered[index], reordered[targetIndex]] = [
    reordered[targetIndex],
    reordered[index]
  ];
  return reordered;
}

function removeDrill(drills: EditablePracticeDrill[], index: number) {
  if (drills.length <= 1) {
    return drills;
  }

  return drills.filter((_, drillIndex) => drillIndex !== index);
}

function addDrill(drills: EditablePracticeDrill[]) {
  if (drills.length >= 10) {
    return drills;
  }

  return [
    ...drills,
    {
      body: "Describe the activity, teaching point, and how players rotate.",
      editorId: `practice-block-${Date.now()}-${drills.length}`,
      minutes: 10,
      title: "New activity"
    }
  ];
}

function validatePracticePlan(drills: DashboardPracticeDrill[]) {
  if (drills.length < 1 || drills.length > 10) {
    return "Practice plans must contain between 1 and 10 drill blocks.";
  }

  if (
    drills.some(
      (drill) =>
        !Number.isInteger(drill.minutes) ||
        drill.minutes < 5 ||
        drill.minutes > 60
    )
  ) {
    return "Each drill must last between 5 and 60 whole minutes.";
  }

  if (drills.some((drill) => !drill.title.trim() || !drill.body.trim())) {
    return "Every drill needs a name and description.";
  }

  const totalMinutes = drills.reduce(
    (total, drill) => total + drill.minutes,
    0
  );

  if (totalMinutes < 60 || totalMinutes > 90) {
    return "Adjust drill durations so the practice totals between 60 and 90 minutes.";
  }

  return null;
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
