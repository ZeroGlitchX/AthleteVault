"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { getCurrentUser } from "@/lib/current-user";
import { getPool } from "@/lib/db";
import { userCanManageLeague } from "@/lib/dashboard";
import { assertLeagueWritable } from "@/lib/entitlement";

export type LeagueRulesState = {
  status: "idle" | "success" | "error";
  message: string;
};

type LeagueRulesRow = {
  rules: Record<string, unknown>;
};

type PeriodType = "quarters" | "halves";
type EqualPlayMode = "none" | "minutes" | "halves";

const periodTypes = new Set<PeriodType>(["quarters", "halves"]);
const equalPlayModes = new Set<EqualPlayMode>(["none", "minutes", "halves"]);

export async function updateLeagueRules(
  _previousState: LeagueRulesState,
  formData: FormData
): Promise<LeagueRulesState> {
  const currentUser = await getCurrentUser("admin");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const periodType = String(formData.get("periodType") ?? "quarters") as PeriodType;
    const periodCount = requiredInteger(formData.get("periodCount"), "period count");
    const periodLengthMin = requiredInteger(
      formData.get("periodLengthMin"),
      "period length"
    );
    const maxFouls = requiredInteger(formData.get("maxFouls"), "max fouls");
    const equalPlayMode = String(formData.get("equalPlayMode") ?? "none") as EqualPlayMode;
    const equalPlayMinutes = optionalInteger(formData.get("equalPlayMinutes"));
    const shotClock = optionalInteger(formData.get("shotClock"));
    const notes = String(formData.get("notes") ?? "").trim();
    const tieBreakPolicy = String(formData.get("tieBreakPolicy") ?? "").trim();

    validateRules({
      equalPlayMinutes,
      equalPlayMode,
      leagueId,
      maxFouls,
      notes,
      periodCount,
      periodLengthMin,
      periodType,
      shotClock,
      tieBreakPolicy
    });

    if (!(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("You do not have permission to manage league rules.");
    }
    await assertLeagueWritable(leagueId);

    const client = await getPool().connect();

    try {
      await client.query("begin");
      const previousRules = await getCurrentRules(client, leagueId);
      const newRules = buildRules({
        equalPlayMinutes,
        equalPlayMode,
        maxFouls,
        notes,
        periodCount,
        periodLengthMin,
        periodType,
        shotClock,
        tieBreakPolicy
      });

      await client.query(
        `
        update leagues
        set rules = $2::jsonb
        where id = $1
        `,
        [leagueId, JSON.stringify(newRules)]
      );
      await client.query(
        `
        insert into league_rule_audit_events (
          league_id,
          changed_by_user_id,
          previous_rules,
          new_rules
        )
        values ($1, $2, $3::jsonb, $4::jsonb)
        `,
        [
          leagueId,
          currentUser.id,
          JSON.stringify(previousRules),
          JSON.stringify(newRules)
        ]
      );
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidatePath(`/leagues/${leagueId}/admin`);
    return { status: "success", message: "League rules saved." };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "League rules could not be saved."
    };
  }
}

async function getCurrentRules(client: PoolClient, leagueId: string) {
  const result = await client.query<LeagueRulesRow>(
    "select rules from leagues where id = $1 for update",
    [leagueId]
  );
  const row = result.rows[0];

  if (!row) {
    throw new Error("League is not available.");
  }

  return row.rules ?? {};
}

function buildRules({
  equalPlayMinutes,
  equalPlayMode,
  maxFouls,
  notes,
  periodCount,
  periodLengthMin,
  periodType,
  shotClock,
  tieBreakPolicy
}: {
  equalPlayMinutes: number | null;
  equalPlayMode: EqualPlayMode;
  maxFouls: number;
  notes: string;
  periodCount: number;
  periodLengthMin: number;
  periodType: PeriodType;
  shotClock: number | null;
  tieBreakPolicy: string;
}) {
  const rules: Record<string, unknown> = {
    max_fouls: maxFouls,
    shot_clock: shotClock,
    notes,
    tie_break_policy: tieBreakPolicy
  };

  if (periodType === "halves") {
    rules.halves = periodCount;
    rules.half_length_min = periodLengthMin;
  } else {
    rules.quarters = periodCount;
    rules.quarter_length_min = periodLengthMin;
  }

  if (equalPlayMode === "minutes") {
    rules.equal_play_minutes = equalPlayMinutes;
    rules.equal_halves = false;
  } else if (equalPlayMode === "halves") {
    rules.equal_play_minutes = null;
    rules.equal_halves = true;
  } else {
    rules.equal_play_minutes = null;
    rules.equal_halves = false;
  }

  return rules;
}

function validateRules({
  equalPlayMinutes,
  equalPlayMode,
  leagueId,
  maxFouls,
  notes,
  periodCount,
  periodLengthMin,
  periodType,
  shotClock,
  tieBreakPolicy
}: {
  equalPlayMinutes: number | null;
  equalPlayMode: EqualPlayMode;
  leagueId: string;
  maxFouls: number;
  notes: string;
  periodCount: number;
  periodLengthMin: number;
  periodType: PeriodType;
  shotClock: number | null;
  tieBreakPolicy: string;
}) {
  if (!leagueId) {
    throw new Error("League is required.");
  }

  if (!periodTypes.has(periodType)) {
    throw new Error("Choose quarters or halves.");
  }

  if (!equalPlayModes.has(equalPlayMode)) {
    throw new Error("Choose a valid equal-play rule.");
  }

  if (periodCount < 1 || periodCount > 8) {
    throw new Error("Period count must be between 1 and 8.");
  }

  if (periodLengthMin < 1 || periodLengthMin > 60) {
    throw new Error("Period length must be between 1 and 60 minutes.");
  }

  if (maxFouls < 1 || maxFouls > 10) {
    throw new Error("Max fouls must be between 1 and 10.");
  }

  if (equalPlayMode === "minutes" && !equalPlayMinutes) {
    throw new Error("Equal-play minutes are required when that rule is selected.");
  }

  if (equalPlayMinutes !== null && (equalPlayMinutes < 1 || equalPlayMinutes > 60)) {
    throw new Error("Equal-play minutes must be between 1 and 60.");
  }

  if (shotClock !== null && (shotClock < 1 || shotClock > 60)) {
    throw new Error("Shot clock must be between 1 and 60 seconds.");
  }

  if (notes.length > 500) {
    throw new Error("Rule notes must be 500 characters or fewer.");
  }

  if (!tieBreakPolicy || tieBreakPolicy.length > 300) {
    throw new Error("Tie-break policy is required and must be 300 characters or fewer.");
  }
}

function requiredInteger(value: FormDataEntryValue | null, label: string) {
  const parsed = optionalInteger(value);

  if (parsed === null) {
    throw new Error(`Enter a valid ${label}.`);
  }

  return parsed;
}

function optionalInteger(value: FormDataEntryValue | null) {
  const raw = String(value ?? "").trim();

  if (!raw) {
    return null;
  }

  if (!/^\d+$/.test(raw)) {
    return null;
  }

  return Number(raw);
}
