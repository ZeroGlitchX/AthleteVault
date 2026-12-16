import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { PlayerEditView } from "@/components/player-edit";
import { getCurrentUser } from "@/lib/current-user";
import { getPlayerEditData } from "@/lib/dashboard";
import { consumeParentInviteReveal } from "@/lib/parent-invites";

export const dynamic = "force-dynamic";

export default async function PlayerEditPage({
  params,
  searchParams
}: {
  params: Promise<{ teamId: string; playerId: string }>;
  searchParams: Promise<{ parentInviteReveal?: string }>;
}) {
  const { teamId, playerId } = await params;
  const { parentInviteReveal } = await searchParams;
  const currentUser = await getCurrentUser("coach");
  const data = await getPlayerEditData(currentUser.id, teamId, playerId);

  if (
    !data.dashboard.teams.some((team) => team.id === teamId) ||
    !data.player ||
    !data.canManageRoster
  ) {
    notFound();
  }

  const generatedParentInviteLink = parentInviteReveal
    ? await consumeParentInviteReveal(teamId, playerId, parentInviteReveal)
    : null;
  const generatedParentInviteUrl = generatedParentInviteLink
    ? await absoluteUrl(generatedParentInviteLink.href)
    : null;

  return (
    <PlayerEditView
      dashboard={data.dashboard}
      guardians={data.guardians}
      generatedParentInviteLink={generatedParentInviteUrl}
      player={data.player}
      canManageRoster={data.canManageRoster}
    />
  );
}

async function absoluteUrl(path: string) {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol =
    requestHeaders.get("x-forwarded-proto") ??
    (process.env.NODE_ENV === "production" ? "https" : "http");

  return host ? `${protocol}://${host}${path}` : path;
}
