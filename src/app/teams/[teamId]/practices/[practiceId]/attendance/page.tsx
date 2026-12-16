import { notFound } from "next/navigation";
import { PracticeAttendanceView } from "@/components/practice-attendance";
import { getCurrentUser } from "@/lib/current-user";
import { getPracticeAttendanceData } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function PracticeAttendancePage({
  params
}: {
  params: Promise<{ teamId: string; practiceId: string }>;
}) {
  const { teamId, practiceId } = await params;
  const currentUser = await getCurrentUser("coach");
  const data = await getPracticeAttendanceData(currentUser.id, teamId, practiceId);

  if (!data.practice || !data.canRecordAttendance) {
    notFound();
  }

  return <PracticeAttendanceView data={{ ...data, practice: data.practice }} />;
}
