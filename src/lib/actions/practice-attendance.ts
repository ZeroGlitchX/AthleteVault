"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";
import { userCanRecordPracticeAttendance } from "@/lib/dashboard";

const attendanceStatuses = new Set(["present", "absent", "excused"]);

export async function savePracticeAttendance(formData: FormData) {
  const currentUser = await getCurrentUser("coach");
  const teamId = String(formData.get("teamId") ?? "");
  const practiceId = String(formData.get("practiceId") ?? "");
  const playerIds = formData.getAll("playerId").map((value) => String(value));

  if (!teamId || !practiceId || !playerIds.length || new Set(playerIds).size !== playerIds.length) {
    throw new Error("Choose a valid practice roster before saving attendance.");
  }

  if (!(await userCanRecordPracticeAttendance(currentUser.id, teamId))) {
    throw new Error("You do not have permission to record practice attendance.");
  }

  const statuses = playerIds.map((playerId) => String(formData.get(`status_${playerId}`) ?? ""));
  const notes = playerIds.map((playerId) => String(formData.get(`notes_${playerId}`) ?? "").trim() || null);

  if (statuses.some((status) => !attendanceStatuses.has(status))) {
    throw new Error("Record present, absent, or excused for every listed player.");
  }

  if (notes.some((note) => (note?.length ?? 0) > 160)) {
    throw new Error("Attendance notes must be 160 characters or fewer.");
  }

  const savedResult = await query<{ saved_count: string }>(
    `
    with input as (
      select *
      from unnest($3::text[], $4::text[], $5::text[]) as attendance(player_id, status, notes)
    ),
    valid_input as (
      select input.player_id, input.status, input.notes
      from input
      join players player
        on player.id = input.player_id
       and player.team_id = $2
      join practices practice
        on practice.id = $1
       and practice.team_id = $2
      left join practice_attendance existing
        on existing.practice_id = practice.id
       and existing.player_id = player.id
      where player.roster_status = 'active'
         or existing.id is not null
    ),
    upserted as (
      insert into practice_attendance (
        practice_id,
        player_id,
        status,
        notes,
        recorded_by_user_id,
        recorded_at
      )
      select $1, valid_input.player_id, valid_input.status, valid_input.notes, $6, now()
      from valid_input
      where (select count(*) from valid_input) = (select count(*) from input)
      on conflict (practice_id, player_id) do update set
        status = excluded.status,
        notes = coalesce(excluded.notes, practice_attendance.notes),
        recorded_by_user_id = excluded.recorded_by_user_id,
        recorded_at = excluded.recorded_at
      returning id
    )
    select count(*)::text as saved_count from upserted
    `,
    [practiceId, teamId, playerIds, statuses, notes, currentUser.id]
  );

  if (Number(savedResult.rows[0]?.saved_count ?? 0) !== playerIds.length) {
    throw new Error("Attendance could not be saved because the active roster changed.");
  }

  revalidatePath(`/teams/${teamId}/practices/${practiceId}/attendance`);
  revalidatePath(`/teams/${teamId}/schedule`);
  revalidatePath(`/teams/${teamId}/admin`);
  redirect(`/teams/${teamId}/practices/${practiceId}/attendance`);
}
