import { notFound } from "next/navigation";
import { BenchNotesHistoryView } from "@/components/bench-notes-history";
import { getCurrentUser } from "@/lib/current-user";
import { getBenchNotesHistoryData } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function BenchNotesHistoryPage({
  params
}: {
  params: Promise<{ teamId: string; gameId: string }>;
}) {
  const { teamId, gameId } = await params;
  const currentUser = await getCurrentUser("coach");
  const data = await getBenchNotesHistoryData(currentUser.id, teamId, gameId);

  // Coaching-layer only: must be a coach of this team and the game must exist.
  if (!data.canView || !data.game) {
    notFound();
  }

  return <BenchNotesHistoryView data={{ ...data, game: data.game }} teamId={teamId} />;
}
