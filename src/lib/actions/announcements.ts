"use server";

import { randomUUID } from "node:crypto";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { assertLeagueWritable } from "@/lib/entitlement";
import { getPool, query } from "@/lib/db";
import { buildAnnouncementEmail, sendEmail } from "@/lib/email";
import {
  userCanManageLeague,
  userCanPostTeamAnnouncement
} from "@/lib/dashboard";

type AnnouncementRecipientRow = {
  user_id: string;
};

type ScheduleReminderEventRow = {
  id: string;
  type: "game" | "practice";
  title: string;
  starts_at: string;
  duration_min: number | null;
  location: string | null;
  notes: string | null;
};

export async function createTeamAnnouncement(formData: FormData) {
  const currentUser = await getCurrentUser("coach");
  const teamId = String(formData.get("teamId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();

  if (!teamId || !title || !body) {
    throw new Error("Team, title, and message are required.");
  }

  if (title.length > 120) {
    throw new Error("Announcement title must be 120 characters or fewer.");
  }

  if (body.length > 1200) {
    throw new Error("Announcement message must be 1,200 characters or fewer.");
  }

  if (!(await userCanPostTeamAnnouncement(currentUser.id, teamId))) {
    throw new Error("You do not have permission to create announcements for this team.");
  }

  await queueTeamAnnouncement({
    authorUserId: currentUser.id,
    body,
    teamId,
    title
  });

  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/announcements`);
  redirect(`/teams/${teamId}/announcements`);
}

export async function createLeagueAnnouncement(formData: FormData) {
  const currentUser = await getCurrentUser("spectator");
  const leagueId = String(formData.get("leagueId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();

  validateAnnouncement(leagueId, title, body, "League");

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("You do not have permission to create league announcements.");
  }

  const recipients = await query<AnnouncementRecipientRow>(
    `
    select distinct membership.user_id
    from memberships membership
    join users recipient on recipient.id = membership.user_id
    left join notification_preferences preference
      on preference.user_id = membership.user_id
     and preference.scope_type = 'league'
     and preference.scope_id = $1
    where not recipient.is_minor
      and coalesce(preference.email_enabled, true)
      and (
        (membership.scope_type = 'league' and membership.scope_id = $1)
        or (
          membership.scope_type = 'organization'
          and membership.scope_id = (
            select organization_id from leagues where id = $1
          )
        )
        or (
          membership.scope_type = 'team'
          and membership.scope_id in (
            select id from teams where league_id = $1
          )
        )
      )
    order by membership.user_id
    `,
    [leagueId]
  );

  await assertLeagueWritable(leagueId);
  await queueAnnouncement({
    authorUserId: currentUser.id,
    body,
    recipientUserIds: recipients.rows.map((recipient) => recipient.user_id),
    scopeId: leagueId,
    scopeType: "league",
    title
  });

  revalidatePath(`/leagues/${leagueId}/admin`);
  revalidatePath(`/leagues/${leagueId}/admin/announcements`);
  revalidatePath("/parent");
}

export async function queueScheduleReminder(formData: FormData) {
  const currentUser = await getCurrentUser("coach");
  const teamId = String(formData.get("teamId") ?? "");
  const eventId = String(formData.get("eventId") ?? "");
  const eventType = String(formData.get("eventType") ?? "");

  if (!teamId || !eventId || !["game", "practice"].includes(eventType)) {
    throw new Error("Choose an upcoming schedule event.");
  }

  if (!(await userCanPostTeamAnnouncement(currentUser.id, teamId))) {
    throw new Error("You do not have permission to queue reminders for this team.");
  }

  const eventResult = await query<ScheduleReminderEventRow>(
    `
    with schedule_event as (
      select
        p.id,
        'practice'::text as type,
        'Practice'::text as title,
        p.starts_at,
        p.duration_min,
        p.location,
        p.notes
      from practices p
      where p.team_id = $1
        and p.id = $2
        and $3 = 'practice'
      union all
      select
        g.id,
        'game'::text as type,
        'vs. ' || g.opponent as title,
        g.starts_at,
        null::integer as duration_min,
        g.location,
        g.notes
      from games g
      where g.team_id = $1
        and g.id = $2
        and $3 = 'game'
    )
    select
      id,
      type,
      title,
      starts_at::text,
      duration_min,
      location,
      notes
    from schedule_event
    where starts_at >= now()
    limit 1
    `,
    [teamId, eventId, eventType]
  );
  const event = eventResult.rows[0];

  if (!event) {
    throw new Error("Only upcoming schedule events can generate reminders.");
  }

  const title = `${capitalize(event.type)} reminder: ${event.title}`;
  const body = buildScheduleReminderBody(event);

  await queueTeamAnnouncement({
    authorUserId: currentUser.id,
    body,
    teamId,
    title
  });

  revalidatePath(`/teams/${teamId}/schedule`);
  revalidatePath(`/teams/${teamId}/announcements`);
  redirect(`/teams/${teamId}/announcements`);
}

async function queueTeamAnnouncement({
  authorUserId,
  body,
  teamId,
  title
}: {
  authorUserId: string;
  body: string;
  teamId: string;
  title: string;
}) {
  const recipientResult = await query<AnnouncementRecipientRow>(
    `
    with recipients as (
      select distinct m.user_id
      from memberships m
      join users u on u.id = m.user_id
      left join notification_preferences np
        on np.user_id = m.user_id
       and np.scope_type = 'team'
       and np.scope_id = m.scope_id
      where m.scope_type = 'team'
        and m.scope_id = $1
        and m.role in ('team_head_coach', 'team_assistant_coach', 'parent')
        and not u.is_minor
        and coalesce(np.email_enabled, true)
    )
    select user_id
    from recipients
    order by user_id
    `,
    [teamId]
  );

  await queueAnnouncement({
    authorUserId,
    body,
    recipientUserIds: recipientResult.rows.map((recipient) => recipient.user_id),
    scopeId: teamId,
    scopeType: "team",
    title
  });
}

async function queueAnnouncement({
  authorUserId,
  body,
  recipientUserIds,
  scopeId,
  scopeType,
  title
}: {
  authorUserId: string;
  body: string;
  recipientUserIds: string[];
  scopeId: string;
  scopeType: "league" | "team";
  title: string;
}) {
  const announcementId = `ann_${randomUUID()}`;
  const client = await getPool().connect();

  try {
    await client.query("begin");
    await client.query(
      `
      insert into announcements (id, author_user_id, scope_type, scope_id, title, body)
      values ($1, $2, $3, $4, $5, $6)
      `,
      [announcementId, authorUserId, scopeType, scopeId, title, body]
    );

    for (const recipientUserId of recipientUserIds) {
      await client.query(
        `
        insert into outbound_messages (
          id,
          announcement_id,
          recipient_user_id,
          channel,
          subject,
          body,
          status
        )
        values ($1, $2, $3, 'email', $4, $5, 'queued')
        `,
        [`om_${randomUUID()}`, announcementId, recipientUserId, title, body]
      );
    }

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  await deliverAnnouncementEmails(announcementId);
}

// Send every queued email for an announcement and record the outcome. A send
// failure never fails the announcement — the message row keeps its status and
// the delivery log carries the reason.
async function deliverAnnouncementEmails(announcementId: string) {
  const pending = await query<{
    id: string;
    email: string;
    title: string | null;
    body: string;
    scope_name: string;
  }>(
    `
    select
      message.id,
      recipient.email,
      message.subject as title,
      message.body,
      coalesce(team.name, league.name, 'AthleteVault') as scope_name
    from outbound_messages message
    join users recipient on recipient.id = message.recipient_user_id
    join announcements announcement on announcement.id = message.announcement_id
    left join teams team
      on announcement.scope_type = 'team' and team.id = announcement.scope_id
    left join leagues league
      on announcement.scope_type = 'league' and league.id = announcement.scope_id
    where message.announcement_id = $1
      and message.channel = 'email'
      and message.status = 'queued'
    `,
    [announcementId]
  );

  for (const message of pending.rows) {
    const rendered = buildAnnouncementEmail({
      scopeName: message.scope_name,
      title: message.title ?? "Announcement",
      body: message.body
    });
    const result = await sendEmail({
      to: message.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text
    });
    const status = result.ok ? "sent" : result.skipped ? "skipped" : "failed";

    await query("update outbound_messages set status = $2 where id = $1", [
      message.id,
      status
    ]).catch(() => {});
    await query(
      `
      insert into message_delivery_logs (
        outbound_message_id, provider, provider_message_id, status, failure_reason
      )
      values ($1, 'resend', $2, $3, $4)
      `,
      [message.id, result.providerMessageId ?? null, status, result.error ?? null]
    ).catch(() => {});
  }
}

export async function removeQueuedLeagueAnnouncement(formData: FormData) {
  const currentUser = await getCurrentUser("spectator");
  const leagueId = String(formData.get("leagueId") ?? "");
  const announcementId = String(formData.get("announcementId") ?? "");

  if (!leagueId || !announcementId) {
    throw new Error("Choose a league announcement to remove.");
  }

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("You do not have permission to remove league announcements.");
  }

  const deleted = await query<{ id: string }>(
    `
    delete from announcements announcement
    where announcement.id = $1
      and announcement.scope_type = 'league'
      and announcement.scope_id = $2
      and not exists (
        select 1 from outbound_messages message
        where message.announcement_id = announcement.id
          and message.status <> 'queued'
      )
    returning announcement.id
    `,
    [announcementId, leagueId]
  );

  if (!deleted.rows[0]) {
    throw new Error("Only announcements with fully queued delivery can be removed.");
  }

  revalidatePath(`/leagues/${leagueId}/admin/announcements`);
  revalidatePath("/parent");
}

export async function updateAnnouncement(formData: FormData) {
  const currentUser = await getCurrentUser("spectator");
  const announcementId = String(formData.get("announcementId") ?? "");
  const scopeType = String(formData.get("scopeType") ?? "");
  const scopeId = String(formData.get("scopeId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();

  if (!["league", "team"].includes(scopeType)) {
    throw new Error("Choose a valid announcement scope.");
  }

  validateAnnouncement(scopeId, title, body, "Announcement");

  const updated = await query<{ id: string }>(
    `
    update announcements
    set
      title = $4,
      body = $5
    where id = $1
      and author_user_id = $2
      and scope_type = $3
      and scope_id = $6
    returning id
    `,
    [announcementId, currentUser.id, scopeType, title, body, scopeId]
  );

  if (!updated.rows[0]) {
    throw new Error("Only the announcement creator can edit this announcement.");
  }

  await query(
    `
    update outbound_messages
    set
      subject = $2,
      body = $3
    where announcement_id = $1
      and status = 'queued'
    `,
    [announcementId, title, body]
  );

  revalidateAnnouncementPaths(scopeType, scopeId, teamId);
}

export async function deleteAnnouncement(formData: FormData) {
  const currentUser = await getCurrentUser("spectator");
  const announcementId = String(formData.get("announcementId") ?? "");
  const scopeType = String(formData.get("scopeType") ?? "");
  const scopeId = String(formData.get("scopeId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");

  if (!announcementId || !scopeId || !["league", "team"].includes(scopeType)) {
    throw new Error("Choose an announcement to delete.");
  }

  const deleted = await query<{ id: string }>(
    `
    delete from announcements announcement
    where announcement.id = $1
      and announcement.author_user_id = $2
      and announcement.scope_type = $3
      and announcement.scope_id = $4
    returning announcement.id
    `,
    [announcementId, currentUser.id, scopeType, scopeId]
  );

  if (!deleted.rows[0]) {
    throw new Error("Only the announcement creator can delete this announcement.");
  }

  revalidateAnnouncementPaths(scopeType, scopeId, teamId);
}

function validateAnnouncement(
  scopeId: string,
  title: string,
  body: string,
  scopeLabel: string
) {
  if (!scopeId || !title || !body) {
    throw new Error(`${scopeLabel}, title, and message are required.`);
  }

  if (title.length > 120) {
    throw new Error("Announcement title must be 120 characters or fewer.");
  }

  if (body.length > 1200) {
    throw new Error("Announcement message must be 1,200 characters or fewer.");
  }
}

function revalidateAnnouncementPaths(
  scopeType: string,
  scopeId: string,
  teamId: string
) {
  if (scopeType === "team") {
    revalidatePath(`/teams/${scopeId}`);
    revalidatePath(`/teams/${scopeId}/announcements`);
  }

  if (scopeType === "league") {
    revalidatePath(`/leagues/${scopeId}/admin`);
    revalidatePath(`/leagues/${scopeId}/admin/announcements`);
  }

  if (teamId) {
    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/teams/${teamId}/announcements`);
  }

  revalidatePath("/parent");
}

export async function removeQueuedTeamAnnouncement(formData: FormData) {
  const currentUser = await getCurrentUser("coach");
  const teamId = String(formData.get("teamId") ?? "");
  const announcementId = String(formData.get("announcementId") ?? "");

  if (!teamId || !announcementId) {
    throw new Error("Choose an announcement to remove.");
  }

  if (!(await userCanPostTeamAnnouncement(currentUser.id, teamId))) {
    throw new Error("You do not have permission to remove announcements for this team.");
  }

  const deleteResult = await query<{ id: string }>(
    `
    delete from announcements a
    where a.id = $1
      and a.scope_type = 'team'
      and a.scope_id = $2
      and not exists (
        select 1
        from outbound_messages om
        where om.announcement_id = a.id
          and om.status <> 'queued'
      )
    returning a.id
    `,
    [announcementId, teamId]
  );

  if (!deleteResult.rows[0]) {
    throw new Error("Only announcements with fully queued delivery can be removed.");
  }

  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/announcements`);
  redirect(`/teams/${teamId}/announcements`);
}

function buildScheduleReminderBody(event: ScheduleReminderEventRow) {
  const startsAt = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(event.starts_at));
  const location = event.location ? ` at ${event.location}` : "";
  const duration = event.duration_min ? ` (${event.duration_min} minutes)` : "";
  const notes = event.notes ? ` Notes: ${event.notes}` : "";

  return `${event.title} is scheduled for ${startsAt}${location}${duration}. Please update availability before the event.${notes}`;
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
