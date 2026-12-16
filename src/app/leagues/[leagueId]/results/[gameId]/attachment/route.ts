import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";
import { userCanManageLeague } from "@/lib/dashboard";

type OfficialResultAttachmentRow = {
  file_name: string;
  content_type: string;
  file_data: Buffer;
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ leagueId: string; gameId: string }> }
) {
  const { leagueId, gameId } = await params;
  const currentUser = await getCurrentUser("admin");

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const attachmentResult = await query<OfficialResultAttachmentRow>(
    `
    select
      attachment.file_name,
      attachment.content_type,
      attachment.file_data
    from official_result_attachments attachment
    join games game
      on game.id = attachment.game_id
     and game.team_id = attachment.team_id
    join teams team on team.id = game.team_id
    where attachment.league_id = $1
      and attachment.game_id = $2
      and team.league_id = $1
      and game.game_type = 'official'
      and game.stats_status in ('submitted', 'verified', 'locked')
    limit 1
    `,
    [leagueId, gameId]
  );
  const attachment = attachmentResult.rows[0];

  if (!attachment) {
    return NextResponse.json({ error: "Scoresheet attachment not found" }, { status: 404 });
  }

  return new Response(new Uint8Array(attachment.file_data), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${safeDownloadName(attachment.file_name)}"`,
      "Content-Type": attachment.content_type,
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function safeDownloadName(fileName: string) {
  return fileName.replace(/[\r\n"\\]/g, "_").slice(0, 180) || "scoresheet";
}
