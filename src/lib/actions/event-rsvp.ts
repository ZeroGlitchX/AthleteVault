"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { query } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";

const schema = z.object({
  eventType: z.enum(["game", "practice"]),
  eventId: z.string().trim().min(1).max(128),
  playerId: z.string().trim().min(1).max(128),
  status: z.enum(["going", "maybe", "not_going"])
});

// Parent/guardian RSVP for an upcoming game or practice. Authorization mirrors the
// parent dashboard's child link: the player must be guardian-linked to the signed-in
// parent (active roster + a parent team membership), the event must belong to that
// player's team, and it must still be upcoming. Anything else is a silent no-op.
export async function setEventRsvp(formData: FormData): Promise<void> {
  const currentUser = await getCurrentUser("parent");

  const parsed = schema.safeParse({
    eventType: formData.get("eventType"),
    eventId: formData.get("eventId"),
    playerId: formData.get("playerId"),
    status: formData.get("status")
  });
  if (!parsed.success) {
    return;
  }
  const { eventType, eventId, playerId, status } = parsed.data;

  // Fixed table name derived from the validated enum (never raw user input).
  const eventTable = eventType === "game" ? "games" : "practices";
  const authorized = await query(
    `
    select 1
    from players p
    join ${eventTable} e on e.id = $2 and e.team_id = p.team_id
    where p.id = $1
      and p.guardian_user_id = $3
      and p.roster_status = 'active'
      and e.starts_at >= now()
      and exists (
        select 1 from memberships m
        where m.user_id = $3
          and m.scope_type = 'team'
          and m.scope_id = p.team_id
          and m.role = 'parent'
      )
    limit 1
    `,
    [playerId, eventId, currentUser.id]
  );
  if (authorized.rows.length === 0) {
    return;
  }

  await query(
    `
    insert into event_attendance_rsvps (player_id, event_type, event_id, status, set_by_user_id, updated_at)
    values ($1, $2, $3, $4, $5, now())
    on conflict (player_id, event_type, event_id) do update set
      status = excluded.status,
      set_by_user_id = excluded.set_by_user_id,
      updated_at = now()
    `,
    [playerId, eventType, eventId, status, currentUser.id]
  );

  revalidatePath("/parent");
}
