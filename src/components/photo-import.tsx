"use client";

import { useState } from "react";
import { AccountActions } from "@/components/account-actions";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import { saveStatImportBatch, submitStatImportBatch } from "@/lib/actions/stat-imports";
import type { DashboardData, GameDetailData } from "@/lib/dashboard";

type PhotoImportPlayer = {
  playerId: string;
  playerName: string;
  jersey: number | null;
  position: string | null;
  teamSide: "home" | "away";
  teamName: string;
};

type ImportRow = {
  id: string;
  playerId: string;
  playerName: string;
  teamSide: "home" | "away";
  minutes: string;
  points: string;
  freeThrows: string;
  twoPointers: string;
  threePointers: string;
  rebounds: string;
  assists: string;
  steals: string;
  turnovers: string;
  fouls: string;
  confidence: string;
};

type SavedImportBatch = {
  id: string;
  sourceType: string;
  sourceFileName: string | null;
  status: string;
  reviewNote: string | null;
  rows: ImportRow[];
};

type PhotoImportPrototypeProps = {
  dashboard: DashboardData;
  game: NonNullable<GameDetailData["game"]>;
  initialBatch: SavedImportBatch | null;
  players: PhotoImportPlayer[];
};

const emptyJson = `{
  "rows": [
    {
      "playerName": "Maya Chen",
      "minutes": 22,
      "points": 11,
      "freeThrows": "3/4",
      "twoPointers": "4/7",
      "threePointers": "0/1",
      "rebounds": 6,
      "assists": 2,
      "steals": 1,
      "turnovers": 2,
      "fouls": 3,
      "confidence": "medium"
    }
  ]
}`;

export function PhotoImportPrototype({
  dashboard,
  game,
  initialBatch,
  players
}: PhotoImportPrototypeProps) {
  const activeTeam = dashboard.activeTeam;
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>(initialBatch?.sourceFileName ?? "No photo selected");
  const [sourceType, setSourceType] = useState(initialBatch?.sourceType ?? "athletevault_scoresheet");
  const [jsonText, setJsonText] = useState(emptyJson);
  const [rows, setRows] = useState<ImportRow[]>(initialBatch?.rows ?? []);
  const [parseMessage, setParseMessage] = useState("Upload a real box-score photo, then paste extracted JSON when testing OCR output.");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const batchStatus = initialBatch?.status ?? "new";
  const canEdit = batchStatus === "new" || batchStatus === "draft";
  const isOfficialGame = game.gameType === "official";

  function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      setPreviewSrc(null);
      setFileName("No photo selected");
      return;
    }

    setFileName(file.name);
    setHasUnsavedChanges(true);
    const reader = new FileReader();
    reader.onload = () => setPreviewSrc(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  }

  function loadRosterRows() {
    setRows(players.map((player) => rowFromPlayer(player)));
    setHasUnsavedChanges(true);
    setParseMessage("Roster rows staged. Fill any values the photo/OCR pass can identify.");
  }

  function parseJsonRows() {
    try {
      const parsed = JSON.parse(jsonText) as { rows?: Array<Partial<ImportRow>> };
      const parsedRows = Array.isArray(parsed.rows) ? parsed.rows : [];

      if (!parsedRows.length) {
        setRows([]);
        setParseMessage("No rows were found. Expected a top-level rows array.");
        return;
      }

      setRows(parsedRows.map((row, index) => normalizeImportRow(row, index, players)));
      setHasUnsavedChanges(true);
      setParseMessage(`${parsedRows.length} extracted row${parsedRows.length === 1 ? "" : "s"} staged for review.`);
    } catch {
      setParseMessage("The pasted extraction JSON is not valid yet.");
    }
  }

  function updateRow(rowId: string, field: keyof ImportRow, value: string) {
    setHasUnsavedChanges(true);
    setRows((currentRows) =>
      currentRows.map((row) => {
        if (row.id !== rowId) {
          return row;
        }

        if (field === "playerId") {
          const matchedPlayer = players.find((player) => player.playerId === value);

          return {
            ...row,
            playerId: value,
            playerName: matchedPlayer?.playerName ?? row.playerName,
            teamSide: matchedPlayer?.teamSide ?? row.teamSide
          };
        }

        return { ...row, [field]: value };
      })
    );
  }

  const totals = summarizeRows(rows);
  const rowsJson = JSON.stringify(rows);

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Coach Workspace" />
          <AccountActions context="Photo Import Prototype" />
        </div>
      </header>

      <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-5">
          {activeTeam ? (
            <TeamSwitcher
              activeTeamId={activeTeam.id}
              destination="schedule"
              teams={dashboard.teams}
            />
          ) : null}

          {activeTeam ? (
            <TeamWorkspaceNav
              activeSection="photo-import"
              canAccessCoachingWorkspace={dashboard.canAccessCoachingWorkspace}
              canManageLeagueOperations={dashboard.canManageLeagueOperations}
              canManageTeamOperations={dashboard.canManageTeamOperations}
              gameId={game.id}
              extraItems={[
                {
                  key: "photo-import",
                  label: "Import",
                  href: `/teams/${activeTeam.id}/games/${game.id}/photo-import`,
                  icon: "import"
                }
              ]}
              leagueId={activeTeam.leagueId}
              teamId={activeTeam.id}
            />
          ) : null}

          <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
            <div className="relative z-10">
              <div className="text-xs font-black uppercase text-vault-gold">
                Review-only prototype
              </div>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-black uppercase leading-none sm:text-5xl">
                    Box-score photo import
                  </h1>
                  <p className="mt-4 max-w-2xl text-slate-300">
                    Test completed AthleteVault scoresheets or real box-score screenshots
                    side-by-side with extracted rows before any data can touch the official record.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <Metric label="Rows" value={rows.length} />
                  <Metric label="Points" value={totals.points} />
                  <Metric label="Status" value={isOfficialGame ? formatStatus(batchStatus) : "Blocked"} />
                </div>
              </div>
            </div>
          </section>

          {!isOfficialGame ? (
            <article className="rounded-panel border border-amber-200 bg-amber-50 p-5 text-sm font-bold text-amber-800">
              Photo stat import is only for official games. Scrimmages and exhibitions use the
              lightweight Game Summary score counter instead.
            </article>
          ) : null}

          <section className="grid items-start gap-6">
            <div className="grid items-start gap-6">
              <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 p-5">
                  <h2 className="text-2xl font-black">Photo Review</h2>
                  <p className="mt-1 text-sm font-bold text-slate-500">
                    Upload a screenshot or photo from the source box score.
                  </p>
                </div>
                <div className="grid gap-5 p-5">
                  <div className="grid gap-4">
                    <label className="grid min-w-0 gap-2 text-sm font-black text-slate-600">
                      Source type
                      <select
                        className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink disabled:bg-slate-100"
                        disabled={!canEdit}
                        onChange={(event) => {
                          setSourceType(event.target.value);
                          setHasUnsavedChanges(true);
                        }}
                        value={sourceType}
                      >
                        <option value="athletevault_scoresheet">AthleteVault scoresheet</option>
                        <option value="external_scoresheet">External scoresheet</option>
                        <option value="manual_entry">Manual transcription</option>
                        <option value="ocr">OCR extraction</option>
                      </select>
                    </label>
                    <label className="grid min-w-0 gap-2 text-sm font-black text-slate-600">
                      Source photo
                      <input
                        accept="image/*"
                        className="min-w-0 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-vault-ink"
                        disabled={!canEdit}
                        onChange={handlePhotoChange}
                        type="file"
                      />
                    </label>
                    <div className="min-w-0 rounded-panel border border-slate-200 bg-slate-50 p-4">
                      <div className="text-xs font-black uppercase text-slate-500">Selected</div>
                      <div className="mt-2 overflow-hidden text-ellipsis break-words text-sm font-black text-vault-ink">
                        {fileName}
                      </div>
                    </div>
                  </div>

                  <div className="grid min-h-[420px] place-items-center overflow-hidden rounded-panel border border-slate-200 bg-slate-50">
                    {previewSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        alt="Uploaded box score preview"
                        className="max-h-[620px] w-full object-contain"
                        src={previewSrc}
                      />
                    ) : (
                      <div className="max-w-md p-8 text-center">
                        <div className="text-5xl font-black text-slate-300">AV</div>
                        <p className="mt-4 text-sm font-bold leading-6 text-slate-500">
                          Choose a real box-score screenshot to evaluate crop quality, readability,
                          and whether the review table below has the right shape.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="rounded-panel border border-slate-200 bg-slate-50 p-4">
                    <div className="text-xs font-black uppercase text-slate-500">Guardrail</div>
                    <p className="mt-2 text-sm font-bold leading-6 text-slate-600">
                      This prototype stages review rows only. It cannot overwrite score,
                      winner, standings, or locked official stats.
                    </p>
                  </div>
                </div>
              </article>

              <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-5">
                  <div>
                    <h2 className="text-2xl font-black">Staged Extraction</h2>
                    <p className="mt-1 text-sm font-bold text-slate-500">
                      Match players and review values before this becomes a future review queue.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="min-h-10 rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-vault-ink transition hover:border-vault-red hover:text-vault-red"
                      disabled={!canEdit}
                      onClick={loadRosterRows}
                      type="button"
                    >
                      Load Roster
                    </button>
                    <button
                      className="min-h-10 rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-[#a70f15]"
                      disabled={!canEdit}
                      onClick={parseJsonRows}
                      type="button"
                    >
                      Parse JSON
                    </button>
                    {canEdit && rows.length ? (
                      <SaveBatchForm
                        batchId={initialBatch?.id ?? ""}
                        disabled={!rows.length}
                        fileName={fileName}
                        gameId={game.id}
                        rowsJson={rowsJson}
                        sourceType={sourceType}
                        teamId={activeTeam?.id ?? ""}
                      />
                    ) : null}
                  </div>
                </div>

                <div className="border-b border-slate-200 bg-slate-50 p-5">
                  <label className="grid gap-2 text-sm font-black text-slate-600">
                    Extracted JSON scratchpad
                    <textarea
                      className="min-h-36 rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-bold leading-5 text-vault-ink"
                      disabled={!canEdit}
                      onChange={(event) => setJsonText(event.target.value)}
                      value={jsonText}
                    />
                  </label>
                  <p className="mt-3 text-sm font-bold text-slate-500">{parseMessage}</p>
                </div>

                {rows.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1180px] border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-white text-left text-xs font-black uppercase text-slate-500">
                          <th className="px-4 py-3">Player</th>
                          <th className="px-2 py-3">Side</th>
                          <th className="px-2 py-3">Min</th>
                          <th className="px-2 py-3">Pts</th>
                          <th className="px-2 py-3">FT</th>
                          <th className="px-2 py-3">2PT</th>
                          <th className="px-2 py-3">3PT</th>
                          <th className="px-2 py-3">Reb</th>
                          <th className="px-2 py-3">Ast</th>
                          <th className="px-2 py-3">Stl</th>
                          <th className="px-2 py-3">TO</th>
                          <th className="px-2 py-3">Fouls</th>
                          <th className="px-2 py-3">Confidence</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y-2 divide-vault-red/45">
                        {rows.map((row) => (
                          <tr className="bg-white" key={row.id}>
                            <td className="px-4 py-3">
                              <select
                                className="h-10 w-56 rounded-md border border-slate-200 bg-white px-2 font-bold text-vault-ink"
                                disabled={!canEdit}
                                onChange={(event) => updateRow(row.id, "playerId", event.target.value)}
                                value={row.playerId}
                              >
                                <option value="">{row.playerName || "Unmatched player"}</option>
                                <optgroup label="Home">
                                  {players.filter((player) => player.teamSide === "home").map((player) => (
                                    <option key={player.playerId} value={player.playerId}>
                                      #{player.jersey ?? "--"} {player.playerName}
                                    </option>
                                  ))}
                                </optgroup>
                                <optgroup label="Away">
                                  {players.filter((player) => player.teamSide === "away").map((player) => (
                                    <option key={player.playerId} value={player.playerId}>
                                      #{player.jersey ?? "--"} {player.playerName}
                                    </option>
                                  ))}
                                </optgroup>
                              </select>
                            </td>
                            <td className="px-2 py-3 text-xs font-black uppercase text-slate-500">
                              {row.teamSide}
                            </td>
                            <EditableStat disabled={!canEdit} field="minutes" row={row} updateRow={updateRow} />
                            <EditableStat disabled={!canEdit} field="points" row={row} updateRow={updateRow} />
                            <EditableStat disabled={!canEdit} field="freeThrows" row={row} updateRow={updateRow} />
                            <EditableStat disabled={!canEdit} field="twoPointers" row={row} updateRow={updateRow} />
                            <EditableStat disabled={!canEdit} field="threePointers" row={row} updateRow={updateRow} />
                            <EditableStat disabled={!canEdit} field="rebounds" row={row} updateRow={updateRow} />
                            <EditableStat disabled={!canEdit} field="assists" row={row} updateRow={updateRow} />
                            <EditableStat disabled={!canEdit} field="steals" row={row} updateRow={updateRow} />
                            <EditableStat disabled={!canEdit} field="turnovers" row={row} updateRow={updateRow} />
                            <EditableStat disabled={!canEdit} field="fouls" row={row} updateRow={updateRow} />
                            <td className="px-2 py-3">
                              <select
                                className="h-10 w-28 rounded-md border border-slate-200 bg-white px-2 font-bold text-vault-ink"
                                disabled={!canEdit}
                                onChange={(event) => updateRow(row.id, "confidence", event.target.value)}
                                value={row.confidence}
                              >
                                <option value="high">High</option>
                                <option value="medium">Medium</option>
                                <option value="low">Low</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="p-5 text-sm font-bold text-slate-500">
                    No staged rows yet. Load the roster for manual review or paste extracted JSON.
                  </p>
                )}
              </article>
            </div>

            <aside className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Review Totals</h2>
                <div className="mt-5 grid gap-3 text-sm">
                  <Signal label="Opponent" value={game.opponent} />
                  <Signal label="Rows staged" value={rows.length} />
                  <Signal label="Points" value={totals.points} />
                  <Signal label="Rebounds" value={totals.rebounds} />
                  <Signal label="Assists" value={totals.assists} />
                  <Signal label="Fouls" value={totals.fouls} />
                </div>
              </article>

              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Review Batch</h2>
                <p className="mt-2 text-sm font-bold leading-6 text-slate-600">
                  Save/update stores reviewer-edited staging rows. Submit routes the batch
                  to League Ops without writing official player stats.
                </p>
                <div className="mt-5 rounded-panel border border-slate-200 bg-slate-50 p-4 text-sm font-bold leading-6 text-slate-600">
                  {hasUnsavedChanges
                    ? "Unsaved edits in staged extraction."
                    : initialBatch
                      ? `${formatStatus(initialBatch.status)} review batch saved. Official stats unchanged.`
                      : "No review batch saved yet."}
                  {initialBatch?.reviewNote ? ` Review note: ${initialBatch.reviewNote}` : ""}
                </div>
                {canEdit ? (
                  <div className="mt-4 grid gap-2">
                    <SaveBatchForm
                      batchId={initialBatch?.id ?? ""}
                      disabled={!rows.length}
                      fileName={fileName}
                      gameId={game.id}
                      rowsJson={rowsJson}
                      sourceType={sourceType}
                      teamId={activeTeam?.id ?? ""}
                    />
                    {initialBatch?.id && !hasUnsavedChanges ? (
                      <form action={submitStatImportBatch}>
                        <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                        <input name="gameId" type="hidden" value={game.id} />
                        <input name="batchId" type="hidden" value={initialBatch.id} />
                        <button
                          className="min-h-10 w-full rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-[#a70f15]"
                          type="submit"
                        >
                          Submit For League Review
                        </button>
                      </form>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-4 rounded-md bg-slate-100 p-3 text-sm font-bold text-slate-500">
                    This batch is no longer editable after submission.
                  </p>
                )}
              </article>
            </aside>
          </section>
        </div>
      </section>
    </main>
  );
}

function SaveBatchForm({
  batchId,
  disabled,
  fileName,
  gameId,
  rowsJson,
  sourceType,
  teamId
}: {
  batchId: string;
  disabled: boolean;
  fileName: string;
  gameId: string;
  rowsJson: string;
  sourceType: string;
  teamId: string;
}) {
  return (
    <form action={saveStatImportBatch}>
      <input name="teamId" type="hidden" value={teamId} />
      <input name="gameId" type="hidden" value={gameId} />
      <input name="batchId" type="hidden" value={batchId} />
      <input name="sourceType" type="hidden" value={sourceType} />
      <input
        name="sourceFileName"
        type="hidden"
        value={fileName === "No photo selected" ? "" : fileName}
      />
      <input name="rowsJson" type="hidden" value={rowsJson} />
      <button
        className="min-h-10 w-full rounded-md bg-vault-night px-4 text-sm font-black text-white transition hover:bg-black disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
        disabled={disabled}
        type="submit"
      >
        Save / Update Review Batch
      </button>
    </form>
  );
}

function EditableStat({
  disabled,
  field,
  row,
  updateRow
}: {
  disabled: boolean;
  field: keyof Pick<
    ImportRow,
    | "minutes"
    | "points"
    | "freeThrows"
    | "twoPointers"
    | "threePointers"
    | "rebounds"
    | "assists"
    | "steals"
    | "turnovers"
    | "fouls"
  >;
  row: ImportRow;
  updateRow: (rowId: string, field: keyof ImportRow, value: string) => void;
}) {
  return (
    <td className="px-2 py-3">
      <input
        className="h-10 w-20 rounded-md border border-slate-200 bg-white px-2 text-right font-black text-vault-ink"
        disabled={disabled}
        onChange={(event) => updateRow(row.id, field, event.target.value)}
        value={row[field]}
      />
    </td>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-24 rounded-md bg-white px-3 py-2 text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.14)]">
      <div className="text-xl font-black">{value}</div>
      <div className="mt-1 text-[10px] font-black uppercase text-slate-500">{label}</div>
    </div>
  );
}

function Signal({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
      <span className="font-bold text-slate-500">{label}</span>
      <span className="text-right font-black">{value}</span>
    </div>
  );
}

function rowFromPlayer(player: PhotoImportPlayer): ImportRow {
  return {
    id: player.playerId,
    playerId: player.playerId,
    playerName: player.playerName,
    teamSide: player.teamSide,
    minutes: "",
    points: "",
    freeThrows: "",
    twoPointers: "",
    threePointers: "",
    rebounds: "",
    assists: "",
    steals: "",
    turnovers: "",
    fouls: "",
    confidence: "medium"
  };
}

function normalizeImportRow(
  row: Partial<ImportRow>,
  index: number,
  players: PhotoImportPlayer[]
): ImportRow {
  const matchedPlayer = players.find((player) =>
    player.playerId === row.playerId ||
    player.playerName.toLowerCase() === String(row.playerName ?? "").toLowerCase()
  );

  return {
    id: matchedPlayer?.playerId ?? `extracted-${index}`,
    playerId: matchedPlayer?.playerId ?? String(row.playerId ?? ""),
    playerName: matchedPlayer?.playerName ?? String(row.playerName ?? "Unmatched player"),
    teamSide: matchedPlayer?.teamSide ?? row.teamSide ?? "home",
    minutes: stringifyStat(row.minutes),
    points: stringifyStat(row.points),
    freeThrows: stringifyStat(row.freeThrows),
    twoPointers: stringifyStat(row.twoPointers),
    threePointers: stringifyStat(row.threePointers),
    rebounds: stringifyStat(row.rebounds),
    assists: stringifyStat(row.assists),
    steals: stringifyStat(row.steals),
    turnovers: stringifyStat(row.turnovers),
    fouls: stringifyStat(row.fouls),
    confidence: ["high", "medium", "low"].includes(String(row.confidence))
      ? String(row.confidence)
      : "medium"
  };
}

function summarizeRows(rows: ImportRow[]) {
  return rows.reduce(
    (summary, row) => ({
      points: summary.points + parseStatNumber(row.points),
      rebounds: summary.rebounds + parseStatNumber(row.rebounds),
      assists: summary.assists + parseStatNumber(row.assists),
      fouls: summary.fouls + parseStatNumber(row.fouls)
    }),
    { points: 0, rebounds: 0, assists: 0, fouls: 0 }
  );
}

function parseStatNumber(value: string) {
  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : 0;
}

function stringifyStat(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  return String(value);
}

function formatStatus(status: string) {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
