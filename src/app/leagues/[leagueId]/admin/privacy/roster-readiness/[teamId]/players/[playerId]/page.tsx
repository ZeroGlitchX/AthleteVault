import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { LeagueAccessRequired } from "@/components/league-access-required";
import { LeaguePlayerOnboarding } from "@/components/league-player-onboarding";
import { getCurrentUser } from "@/lib/current-user";
import { getLeaguePlayerOnboardingData } from "@/lib/dashboard";
import { consumeParentInviteReveal } from "@/lib/parent-invites";

export const dynamic = "force-dynamic";

export default async function LeaguePlayerOnboardingPage({
  params,
  searchParams
}: {
  params: Promise<{ leagueId: string; teamId: string; playerId: string }>;
  searchParams: Promise<{
    consentRecorded?: string;
    guardianContactCreated?: string;
    guardianLinked?: string;
    parentInviteQueued?: string;
    parentInviteReveal?: string;
    step?: string;
  }>;
}) {
  const { leagueId, teamId, playerId } = await params;
  const {
    consentRecorded,
    guardianContactCreated,
    guardianLinked,
    parentInviteQueued,
    parentInviteReveal,
    step
  } = await searchParams;
  const currentUser = await getCurrentUser("admin");
  const data = await getLeaguePlayerOnboardingData(
    currentUser.id,
    leagueId,
    teamId,
    playerId
  );

  if (!data.league) {
    notFound();
  }

  if (!data.canManageLeague) {
    return <LeagueAccessRequired />;
  }

  if (!data.team || !data.player) {
    notFound();
  }

  const generatedParentInviteLink = parentInviteReveal
    ? await consumeParentInviteReveal(teamId, playerId, parentInviteReveal)
    : null;
  const generatedParentInviteUrl = generatedParentInviteLink
    ? await absoluteUrl(generatedParentInviteLink.href)
    : null;

  return (
    <LeaguePlayerOnboarding
      consentRecorded={consentRecorded === "1"}
      data={data}
      generatedParentInviteLink={generatedParentInviteUrl}
      guardianContactCreated={guardianContactCreated === "1"}
      guardianLinked={guardianLinked === "1"}
      parentInviteQueued={parentInviteQueued === "1"}
      workflowStep={parseWorkflowStep(step)}
    />
  );
}

function parseWorkflowStep(value: string | undefined) {
  return value === "guardian" || value === "consent" || value === "invite"
    ? value
    : "full";
}

async function absoluteUrl(path: string) {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol =
    requestHeaders.get("x-forwarded-proto") ??
    (process.env.NODE_ENV === "production" ? "https" : "http");

  return host ? `${protocol}://${host}${path}` : path;
}
