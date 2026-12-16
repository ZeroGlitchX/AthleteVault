import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { getDashboardData, type DashboardData } from "@/lib/dashboard";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { buildPregamePdf } from "@/lib/pdf/pregame";

export const dynamic = "force-dynamic";

// PDF twin of the printable pre-game summary: same auth and the same
// coach-decision snapshot the HTML page renders.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ teamId: string }> }
) {
  const { teamId } = await params;
  const currentUser = await getCurrentUser("coach");
  const dashboard = await getDashboardData(currentUser.id, teamId);

  const team = dashboard.activeTeam;
  if (!dashboard.teams.some((candidate) => candidate.id === teamId) || !team) {
    notFound();
  }

  const spotlight = dashboard.spotlight;
  const savedLineup = spotlight.savedSelection.selectedPlayerIds.flatMap((playerId) => {
    const player = spotlight.availabilityPlayers.find(
      (candidate) => candidate.playerId === playerId
    );
    return player ? [player] : [];
  });
  const selectedOption = spotlight.lineupOptions.find(
    (option) => option.id === spotlight.savedSelection.selectedLineupId
  );
  const practicePlan = spotlight.savedSelection.savedPracticePlan.length
    ? spotlight.savedSelection.savedPracticePlan
    : spotlight.practicePlan;
  const unavailablePlayers = spotlight.availabilityPlayers.filter(
    (player) => player.status !== "available"
  );

  const pdf = await buildPregamePdf({
    teamName: team.name,
    contextLine: [team.organizationName, team.leagueName, team.seasonName]
      .filter(Boolean)
      .join(" - "),
    coachName: dashboard.coachName,
    hasGame: Boolean(spotlight.gameId),
    opponent: spotlight.opponent,
    tipoff: spotlight.startsAt ? formatDateTime(spotlight.startsAt) : "Time pending",
    location: spotlight.location ?? "Location pending",
    planLabel: `${formatGamePlanLabel(spotlight.gamePlan.primaryEmphasis)} - ${formatGamePlanLabel(spotlight.gamePlan.pace)} pace`,
    availability: {
      readyCount: spotlight.availabilityPlayers.filter(
        (player) => player.status === "available"
      ).length,
      flagged: unavailablePlayers.map((player) => ({
        jersey: player.jersey,
        name: player.name,
        status: player.status,
        notes: player.notes
      }))
    },
    lineup: savedLineup.map((player) => ({
      jersey: player.jersey,
      name: player.name,
      position: player.position
    })),
    lineupSavedLabel: spotlight.savedSelection.lineupSavedAt
      ? `Saved ${formatDateTime(spotlight.savedSelection.lineupSavedAt)}`
      : "Coach decision pending",
    rotationEyebrow:
      selectedOption?.label ?? formatGamePlanLabel(spotlight.gamePlan.preferredLineupId),
    rotationFocus: selectedOption?.focus ?? null,
    reasons: (selectedOption?.reasons.length ? selectedOption.reasons : spotlight.reasons)
      .slice(0, 3)
      .map((reason) => ({ label: reason.label, body: reason.body })),
    opponentNotes: spotlight.gamePlan.opponentNotes,
    practiceEyebrow: spotlight.savedSelection.practiceSavedAt
      ? `Saved ${formatDateTime(spotlight.savedSelection.practiceSavedAt)}`
      : "Generated plan - not saved",
    drills: practicePlan.map((drill) => ({
      minutes: drill.minutes,
      title: drill.title,
      body: drill.body
    }))
  });

  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="pregame-${slug(team.name)}.pdf"`,
      "Cache-Control": "private, no-store"
    }
  });
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "team";
}

function formatGamePlanLabel(
  value:
    | DashboardData["spotlight"]["gamePlan"]["primaryEmphasis"]
    | DashboardData["spotlight"]["gamePlan"]["pace"]
    | DashboardData["spotlight"]["gamePlan"]["preferredLineupId"]
) {
  return value
    .split(/[_-]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}
