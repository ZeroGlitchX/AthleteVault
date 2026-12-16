import { NextResponse } from "next/server";
import { buildICalendar, type CalendarEvent } from "@/lib/calendar";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";
import { userCanManageLeague } from "@/lib/dashboard";

type LeagueRow = {
  name: string;
};

type LeagueCalendarEventRow = {
  id: string;
  team_id: string;
  team_name: string;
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
  { params }: { params: Promise<{ leagueId: string }> }
) {
  const { leagueId } = await params;
  const currentUser = await getCurrentUser("admin");

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    return NextResponse.json({ error: "League not found" }, { status: 404 });
  }

  const [leagueResult, eventsResult] = await Promise.all([
    query<LeagueRow>("select name from leagues where id = $1", [leagueId]),
    query<LeagueCalendarEventRow>(
      `
      select
        event.id,
        event.team_id,
        event.team_name,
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
          game.id,
          game.team_id,
          team.name as team_name,
          'game'::text as event_type,
          game.opponent,
          game.game_type,
          game.competition_stage,
          game.postseason_label,
          game.starts_at,
          90::integer as duration_min,
          game.location,
          game.notes,
          case
            when game.outcome is null then null
            else game.outcome || ' ' || game.our_score || '-' || game.opponent_score
          end as result,
          game.created_at
        from games game
        join teams team on team.id = game.team_id
        where team.league_id = $1

        union all

        select
          practice.id,
          practice.team_id,
          team.name as team_name,
          'practice'::text as event_type,
          null::text as opponent,
          null::text as game_type,
          null::text as competition_stage,
          null::text as postseason_label,
          practice.starts_at,
          practice.duration_min,
          practice.location,
          practice.notes,
          null::text as result,
          practice.created_at
        from practices practice
        join teams team on team.id = practice.team_id
        where team.league_id = $1
      ) event
      order by event.starts_at, event.team_name
      `,
      [leagueId]
    )
  ]);
  const league = leagueResult.rows[0];

  if (!league) {
    return NextResponse.json({ error: "League not found" }, { status: 404 });
  }

  const url = new URL(request.url);
  const origin = requestOrigin(request, url);
  const calendarName = `${league.name} Schedule`;
  const calendarEvents = eventsResult.rows.map((event) =>
    mapLeagueCalendarEvent(event, origin)
  );

  return new Response(buildICalendar(calendarName, calendarEvents), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${slugify(league.name)}-schedule.ics"`,
      "Content-Type": "text/calendar; charset=utf-8",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function mapLeagueCalendarEvent(
  event: LeagueCalendarEventRow,
  origin: string
): CalendarEvent {
  const startsAt = new Date(event.starts_at);
  const endsAt = new Date(startsAt.getTime() + event.duration_min * 60_000);
  const isGame = event.event_type === "game";
  const title = isGame
    ? `${event.team_name} vs. ${event.opponent}`
    : `${event.team_name} Practice`;
  const details = [
    isGame && event.game_type ? `${formatLabel(event.game_type)} game` : "Team practice",
    event.competition_stage
      ? `Stage: ${event.postseason_label ?? formatLabel(event.competition_stage)}`
      : null,
    event.result ? `Result: ${event.result}` : null,
    event.notes
  ].filter((value): value is string => Boolean(value));

  return {
    uid: `league-${event.event_type}-${event.id}@athletevault.app`,
    title,
    startsAt: event.starts_at,
    endsAt: endsAt.toISOString(),
    createdAt: event.created_at,
    location: event.location,
    description: details.join("\n") || null,
    url: isGame ? `${origin}/teams/${event.team_id}/games/${event.id}` : null
  };
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "league";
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
