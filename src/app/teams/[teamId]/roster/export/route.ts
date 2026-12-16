import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";
import { userCanUseRosterCsv } from "@/lib/dashboard";

type ExportPlayerRow = {
  id: string;
  name: string;
  jersey: number | null;
  position: string | null;
  height_in: number | null;
  birthdate: string;
  guardian_user_id: string | null;
  guardian_email: string | null;
  guardian_name: string | null;
  guardian_consent_recorded: boolean;
  age_exception: boolean;
  skill_tags: string[];
  notes: string | null;
};

type TeamRow = {
  name: string;
};

const rosterCsvHeaders = [
  "player_id",
  "name",
  "jersey",
  "position",
  "height_in",
  "birthdate",
  "guardian_user_id",
  "guardian_email",
  "guardian_name",
  "guardian_consent_recorded",
  "age_exception",
  "skill_tags",
  "notes"
];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ teamId: string }> }
) {
  const { teamId } = await params;
  const currentUser = await getCurrentUser("coach");

  if (!(await userCanUseRosterCsv(currentUser.id, teamId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [teamResult, playersResult] = await Promise.all([
    query<TeamRow>("select name from teams where id = $1", [teamId]),
    query<ExportPlayerRow>(
      `
      select
        p.id,
        p.name,
        p.jersey,
        p.position,
        p.height_in,
        p.birthdate::text,
        p.guardian_user_id,
        u.email as guardian_email,
        u.name as guardian_name,
        (p.guardian_consent_at is not null) as guardian_consent_recorded,
        p.age_exception,
        p.skill_tags,
        p.notes
      from players p
      left join users u on u.id = p.guardian_user_id
      where p.team_id = $1
        and p.roster_status = 'active'
      order by p.jersey nulls last, p.name
      `,
      [teamId]
    )
  ]);
  const team = teamResult.rows[0];

  if (!team) {
    return NextResponse.json({ error: "Team not found" }, { status: 404 });
  }

  const csvRows = [
    rosterCsvHeaders,
    ...playersResult.rows.map((player) => [
      player.id,
      player.name,
      player.jersey ?? "",
      player.position ?? "",
      player.height_in ?? "",
      player.birthdate,
      player.guardian_user_id ?? "",
      player.guardian_email ?? "",
      player.guardian_name ?? "",
      player.guardian_consent_recorded ? "yes" : "no",
      player.age_exception ? "yes" : "no",
      player.skill_tags.join("|"),
      player.notes ?? ""
    ])
  ];
  const body = csvRows.map((row) => row.map(csvCell).join(",")).join("\n");
  const filename = `${slugify(team.name)}-roster.csv`;

  return new Response(body, {
    headers: {
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Type": "text/csv; charset=utf-8"
    }
  });
}

function csvCell(value: string | number) {
  let stringValue = String(value);

  // AV-003: a cell beginning with =, +, -, @, tab, or CR is interpreted as a
  // formula by Excel and Google Sheets. Prefix a single quote so the cell is
  // always treated as literal text (formula injection).
  if (/^[=+\-@\t\r]/.test(stringValue)) {
    stringValue = `'${stringValue}`;
  }

  if (!/[",\n\r]/.test(stringValue)) {
    return stringValue;
  }

  return `"${stringValue.replaceAll('"', '""')}"`;
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "team";
}
