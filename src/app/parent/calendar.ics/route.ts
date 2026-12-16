import { NextResponse } from "next/server";
import { buildICalendar, type CalendarEvent } from "@/lib/calendar";
import { getCurrentUser } from "@/lib/current-user";
import { getParentDashboardData } from "@/lib/dashboard";
import { query } from "@/lib/db";

type CalendarEventRow = {
  id: string;
  event_type: "game" | "practice";
  team_id: string;
  opponent: string | null;
  game_type: string | null;
  competition_stage: string | null;
  postseason_label: string | null;
  starts_at: string;
  duration_min: number;
  location: string | null;
  notes: string | null;
  result: string | null;
  created_at: string;
};

export async function GET(request: Request) {
  const currentUser = await getCurrentUser("parent");
  const data = await getParentDashboardData(currentUser.id);

  const url = new URL(request.url);
  const childParam = url.searchParams.get("child");
  const eventType = url.searchParams.get("eventType");
  const eventId = url.searchParams.get("eventId");

  if (
    (eventType || eventId) &&
    (!eventId || (eventType !== "game" && eventType !== "practice"))
  ) {
    return NextResponse.json({ error: "Calendar event is not valid" }, { status: 400 });
  }

  const children = childParam
    ? data.children.filter((child) => child.id === childParam)
    : data.children;
  const teamNames = new Map(children.map((child) => [child.teamId, child.teamName]));
  const teamIds = [...teamNames.keys()];

  if (!teamIds.length) {
    return NextResponse.json({ error: "No linked schedule found" }, { status: 404 });
  }

  const eventsResult = await query<CalendarEventRow>(
    `
    select
      event.id,
      event.event_type,
      event.team_id,
      event.opponent,
      event.game_type,
      event.competition_stage,
      event.postseason_label,
      event.starts_at::text,
      event.duration_min,
      event.location,
      event.notes,
      event.result,
      event.created_at::text
    from (
      select
        g.id, 'game'::text as event_type, g.team_id, g.opponent, g.game_type,
        g.competition_stage, g.postseason_label, g.starts_at, 90::integer as duration_min,
        g.location, g.notes,
        case when g.outcome is null then null
          else g.outcome || ' ' || g.our_score || '-' || g.opponent_score end as result,
        g.created_at
      from games g
      where g.team_id = any($1::text[])

      union all

      select
        p.id, 'practice'::text as event_type, p.team_id, null::text as opponent,
        null::text as game_type, null::text as competition_stage, null::text as postseason_label,
        p.starts_at, p.duration_min, p.location, p.notes, null::text as result, p.created_at
      from practices p
      where p.team_id = any($1::text[])
    ) event
    order by event.starts_at
    `,
    [teamIds]
  );

  let rows = eventsResult.rows;
  if (eventType && eventId) {
    rows = rows.filter((row) => row.event_type === eventType && row.id === eventId);
    if (!rows.length) {
      return NextResponse.json({ error: "Schedule event not found" }, { status: 404 });
    }
  } else {
    const now = Date.now();
    rows = rows.filter((row) => new Date(row.starts_at).getTime() >= now);
  }

  const origin = requestOrigin(request, url);
  const calendarEvents = rows.map((row) =>
    mapCalendarEvent(row, teamNames.get(row.team_id) ?? "Team", origin)
  );

  const single = Boolean(eventType && eventId);
  const calendarName = single
    ? calendarEvents[0].title
    : children.length === 1
      ? `${children[0].name} Schedule`
      : "AthleteVault Family Schedule";
  const filename = single
    ? `${slugify(calendarEvents[0].title)}.ics`
    : `${slugify(calendarName)}.ics`;

  return new Response(buildICalendar(calendarName, calendarEvents), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Type": "text/calendar; charset=utf-8",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function mapCalendarEvent(
  row: CalendarEventRow,
  teamName: string,
  origin: string
): CalendarEvent {
  const startsAt = new Date(row.starts_at);
  const durationMin = row.duration_min || (row.event_type === "game" ? 90 : 60);
  const endsAt = new Date(startsAt.getTime() + durationMin * 60_000);
  const isGame = row.event_type === "game";
  const title = isGame ? `${teamName} vs. ${row.opponent}` : `${teamName} Practice`;
  const stageLabel =
    row.competition_stage && row.competition_stage !== "regular_season"
      ? formatLabel(row.competition_stage)
      : null;
  const details = [
    isGame
      ? [stageLabel, row.game_type ? formatLabel(row.game_type) : "Game"]
          .filter(Boolean)
          .join(" ")
      : "Team practice",
    row.result ? `Result: ${row.result}` : null,
    row.notes
  ].filter((value): value is string => Boolean(value));

  return {
    uid: `${row.event_type}-${row.id}@athletevault.app`,
    title,
    startsAt: row.starts_at,
    endsAt: endsAt.toISOString(),
    createdAt: row.created_at,
    location: row.location,
    description: details.join("\n") || null,
    url: `${origin}/parent`
  };
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "schedule";
}

function requestOrigin(request: Request, url: URL) {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost ?? request.headers.get("host");

  if (host) {
    return `${forwardedProto ?? url.protocol.replace(":", "")}://${host}`;
  }

  return url.origin;
}
