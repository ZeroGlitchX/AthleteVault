import { NextResponse } from "next/server";
import { buildICalendar, type CalendarEvent } from "@/lib/calendar";
import { getCurrentUser } from "@/lib/current-user";
import { getDashboardData } from "@/lib/dashboard";
import { query } from "@/lib/db";

type TeamRow = {
  name: string;
};

type CalendarEventRow = {
  id: string;
  event_type: "game" | "practice";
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

export async function GET(
  request: Request,
  { params }: { params: Promise<{ teamId: string }> }
) {
  const { teamId } = await params;
  const currentUser = await getCurrentUser("coach");
  const dashboard = await getDashboardData(currentUser.id, teamId);

  if (!dashboard.teams.some((team) => team.id === teamId)) {
    return NextResponse.json({ error: "Team not found" }, { status: 404 });
  }

  const url = new URL(request.url);
  const eventType = url.searchParams.get("eventType");
  const eventId = url.searchParams.get("eventId");

  if (
    (eventType || eventId) &&
    (!eventId || (eventType !== "game" && eventType !== "practice"))
  ) {
    return NextResponse.json({ error: "Calendar event is not valid" }, { status: 400 });
  }

  const [teamResult, eventsResult] = await Promise.all([
    query<TeamRow>("select name from teams where id = $1", [teamId]),
    query<CalendarEventRow>(
      `
      select
        event.id,
        event.event_type,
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
          g.id,
          'game'::text as event_type,
          g.opponent,
          g.game_type,
          g.competition_stage,
          g.postseason_label,
          g.starts_at,
          90::integer as duration_min,
          g.location,
          g.notes,
          case
            when g.outcome is null then null
            else g.outcome || ' ' || g.our_score || '-' || g.opponent_score
          end as result,
          g.created_at
        from games g
        where g.team_id = $1

        union all

        select
          p.id,
          'practice'::text as event_type,
          null::text as opponent,
          null::text as game_type,
          null::text as competition_stage,
          null::text as postseason_label,
          p.starts_at,
          p.duration_min,
          p.location,
          p.notes,
          null::text as result,
          p.created_at
        from practices p
        where p.team_id = $1
      ) event
      order by event.starts_at
      `,
      [teamId]
    )
  ]);
  const team = teamResult.rows[0];

  if (!team) {
    return NextResponse.json({ error: "Team not found" }, { status: 404 });
  }

  const selectedRows =
    eventType && eventId
      ? eventsResult.rows.filter(
          (event) => event.event_type === eventType && event.id === eventId
        )
      : eventsResult.rows;

  if (eventType && eventId && !selectedRows.length) {
    return NextResponse.json({ error: "Schedule event not found" }, { status: 404 });
  }

  const origin = requestOrigin(request, url);
  const calendarEvents = selectedRows.map((event) =>
    mapCalendarEvent(event, team.name, origin, teamId)
  );
  const calendarName =
    eventType && eventId ? calendarEvents[0].title : `${team.name} Schedule`;
  const filename =
    eventType && eventId
      ? `${slugify(calendarEvents[0].title)}.ics`
      : `${slugify(team.name)}-schedule.ics`;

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
  event: CalendarEventRow,
  teamName: string,
  origin: string,
  teamId: string
): CalendarEvent {
  const startsAt = new Date(event.starts_at);
  const endsAt = new Date(startsAt.getTime() + event.duration_min * 60_000);
  const isGame = event.event_type === "game";
  const title = isGame ? `${teamName} vs. ${event.opponent}` : `${teamName} Practice`;
  const details = [
    isGame && event.game_type ? `${formatLabel(event.game_type)} game` : "Team practice",
    event.competition_stage
      ? `Stage: ${event.postseason_label ?? formatLabel(event.competition_stage)}`
      : null,
    event.result ? `Result: ${event.result}` : null,
    event.notes
  ].filter((value): value is string => Boolean(value));

  return {
    uid: `${event.event_type}-${event.id}@athletevault.app`,
    title,
    startsAt: event.starts_at,
    endsAt: endsAt.toISOString(),
    createdAt: event.created_at,
    location: event.location,
    description: details.join("\n") || null,
    url: isGame ? `${origin}/teams/${teamId}/games/${event.id}` : null
  };
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "event";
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
