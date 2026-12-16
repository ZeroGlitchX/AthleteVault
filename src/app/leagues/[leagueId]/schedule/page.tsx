import { notFound } from "next/navigation";
import { LeagueAccessRequired } from "@/components/league-access-required";
import {
  PrintableLeagueSchedule,
  type PrintableLeagueScheduleEvent
} from "@/components/league-schedule-print";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";
import { userCanManageLeague } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

type LeagueRow = {
  id: string;
  name: string;
  organization_name: string;
};

type LeagueScheduleEventRow = {
  id: string;
  team_id: string;
  team_name: string;
  division_name: string | null;
  season_name: string | null;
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
};

export default async function PrintableLeagueSchedulePage({
  params
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const { leagueId } = await params;
  const currentUser = await getCurrentUser("admin");
  const [canManageLeague, leagueResult] = await Promise.all([
    userCanManageLeague(currentUser.id, leagueId),
    query<LeagueRow>(
      `
      select
        league.id,
        league.name,
        organization.name as organization_name
      from leagues league
      join organizations organization on organization.id = league.organization_id
      where league.id = $1
      `,
      [leagueId]
    )
  ]);
  const league = leagueResult.rows[0];

  if (!league) {
    notFound();
  }

  if (!canManageLeague) {
    return <LeagueAccessRequired />;
  }

  const eventsResult = await query<LeagueScheduleEventRow>(
      `
      select
        event.id,
        event.team_id,
        event.team_name,
        event.division_name,
        event.season_name,
        event.event_type,
        event.opponent,
        event.game_type,
        event.competition_stage,
        event.postseason_label,
        event.starts_at::text,
        event.duration_min,
        event.location,
        event.notes,
        event.result
      from (
        select
          game.id,
          game.team_id,
          team.name as team_name,
          division.name as division_name,
          season.name as season_name,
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
          end as result
        from games game
        join teams team on team.id = game.team_id
        left join divisions division on division.id = team.division_id
        left join seasons season on season.id = team.season_id
        where team.league_id = $1

        union all

        select
          practice.id,
          practice.team_id,
          team.name as team_name,
          division.name as division_name,
          season.name as season_name,
          'practice'::text as event_type,
          null::text as opponent,
          null::text as game_type,
          null::text as competition_stage,
          null::text as postseason_label,
          practice.starts_at,
          practice.duration_min,
          practice.location,
          practice.notes,
          null::text as result
        from practices practice
        join teams team on team.id = practice.team_id
        left join divisions division on division.id = team.division_id
        left join seasons season on season.id = team.season_id
        where team.league_id = $1
      ) event
      order by event.starts_at, event.team_name
      `,
      [leagueId]
    );

  return (
    <PrintableLeagueSchedule
      events={eventsResult.rows.map(mapScheduleEvent)}
      league={{
        id: league.id,
        name: league.name,
        organizationName: league.organization_name
      }}
    />
  );
}

function mapScheduleEvent(event: LeagueScheduleEventRow): PrintableLeagueScheduleEvent {
  return {
    id: event.id,
    teamId: event.team_id,
    teamName: event.team_name,
    divisionName: event.division_name,
    seasonName: event.season_name,
    eventType: event.event_type,
    opponent: event.opponent,
    gameType: event.game_type,
    competitionStage: event.competition_stage,
    postseasonLabel: event.postseason_label,
    startsAt: event.starts_at,
    durationMin: event.duration_min,
    location: event.location,
    result: event.result,
    notes: event.notes
  };
}
