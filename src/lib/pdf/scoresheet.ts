import "server-only";
import { Sheet, createPdf, GRAY, INK, LIGHT } from "@/lib/pdf/doc";

// Letter landscape, mirroring the printable HTML scoresheet's three pages:
// cover (score by period, officials, rules, signoffs), home stats, away stats.

const PAGE_W = 792;
const PAGE_H = 612;
const MARGIN = 24;
const FRAME_X = MARGIN;
const FRAME_Y = MARGIN;
const FRAME_W = PAGE_W - MARGIN * 2;
const FRAME_H = PAGE_H - MARGIN * 2;

const STAT_COLUMNS = ["Min", "FTM-A", "2PM-A", "3PM-A", "Pts", "Reb", "Ast", "Stl", "TO", "Fouls"];

export type ScoresheetPdfPlayer = {
  jersey: number | null;
  name: string;
  position: string | null;
};

export type ScoresheetPdfInput = {
  gameId: string;
  homeName: string;
  awayName: string;
  homeSeed: number | null;
  awaySeed: number | null;
  leagueName: string | null;
  stageLabel: string;
  dateLabel: string;
  location: string;
  periodLabels: string[];
  rules: {
    format: string;
    fouls: string;
    equalPlay: string;
    shotClock: string;
    notes: string | null;
  } | null;
  homePlayers: ScoresheetPdfPlayer[];
  awayPlayers: ScoresheetPdfPlayer[];
};

export async function buildScoresheetPdf(input: ScoresheetPdfInput): Promise<Uint8Array> {
  const { doc, fonts } = await createPdf();
  doc.setTitle(`AthleteVault Scoresheet - ${input.homeName} vs ${input.awayName}`);

  drawCoverPage(new Sheet(doc.addPage([PAGE_W, PAGE_H]), fonts), input);
  drawStatsPage(new Sheet(doc.addPage([PAGE_W, PAGE_H]), fonts), input, {
    pageNumber: 2,
    pageLabel: "Home Player Stats",
    teamName: input.homeName,
    opponentName: input.awayName,
    players: input.homePlayers,
    rosterNote: null,
    signoffs: [
      { title: "Home Roster", lines: ["Coach initials", "Players listed"] },
      { title: "Home Totals", lines: ["Points", "Team fouls"] },
      { title: "Book Check", lines: ["Halftime", "Final"] }
    ]
  });
  drawStatsPage(new Sheet(doc.addPage([PAGE_W, PAGE_H]), fonts), input, {
    pageNumber: 3,
    pageLabel: "Away Player Stats",
    teamName: input.awayName,
    opponentName: input.homeName,
    players: input.awayPlayers,
    rosterNote: input.awayPlayers.length
      ? null
      : "Away roster not registered or unavailable. Use the blank rows.",
    signoffs: [
      { title: "Final Score Confirmed", lines: ["Home", "Away"] },
      { title: "Review Signoff", lines: ["Scorekeeper", "Coach/League Ops"] },
      { title: "Submission", lines: ["Submitted at", "Reviewed at"] }
    ]
  });

  return doc.save();
}

function drawCoverPage(sheet: Sheet, input: ScoresheetPdfInput) {
  const { bold } = sheet.fonts;
  sheet.rect(FRAME_X, FRAME_Y, FRAME_W, FRAME_H, { border: 2 });

  // ---- header band
  const headerH = 148;
  const idBoxW = 220;
  const idBoxX = FRAME_X + FRAME_W - idBoxW;
  sheet.line(FRAME_X, FRAME_Y + headerH, FRAME_X + FRAME_W, FRAME_Y + headerH, 2);
  sheet.line(idBoxX, FRAME_Y, idBoxX, FRAME_Y + headerH, 2);

  let y = FRAME_Y + 18;
  sheet.text("ATHLETEVAULT", FRAME_X + 14, y, { size: 8, font: bold, charSpace: 1 });
  y += 12;
  sheet.text("OFFICIAL SCORESHEET", FRAME_X + 14, y, { size: 26, font: bold });
  y += 38;

  const home = `${input.homeSeed ? `(${input.homeSeed}) ` : ""}${input.homeName}`;
  const away = `${input.awaySeed ? `(${input.awaySeed}) ` : ""}${input.awayName}`;
  const lines: Array<[string, string]> = [
    ["Home", home],
    ["Away", away],
    ...(input.leagueName ? ([["League", input.leagueName]] as Array<[string, string]>) : []),
    ["Stage", input.stageLabel],
    ["Date", input.dateLabel],
    ["Location", input.location]
  ];
  const colW = (idBoxX - FRAME_X - 28 - 16) / 2;
  lines.forEach((entry, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    sheetLine(sheet, entry[0], entry[1], FRAME_X + 14 + col * (colW + 16), y + row * 24, colW);
  });

  // id box
  let iy = FRAME_Y + 18;
  sheet.text("IMPORT MATCH", idBoxX + 12, iy, { size: 8, font: bold });
  sheet.text("PAGE 1 OF 3", idBoxX + idBoxW - 12, iy, { size: 8, font: bold, align: "right" });
  iy += 16;
  iy += sheet.paragraph(input.gameId, idBoxX + 12, iy, idBoxW - 24, {
    size: 9,
    font: sheet.fonts.mono
  });
  iy += 8;
  sheet.paragraph(
    "Keep this id visible in photos so review imports can be matched to the correct game.",
    idBoxX + 12,
    iy,
    idBoxW - 24,
    { size: 7.5, color: GRAY }
  );

  // ---- middle band: score by period + officials/rules
  const midTop = FRAME_Y + headerH;
  const footerH = 108;
  const midBottom = FRAME_Y + FRAME_H - footerH;
  const rulesBoxW = 250;
  const rulesX = FRAME_X + FRAME_W - rulesBoxW;
  sheet.line(rulesX, midTop, rulesX, midBottom, 2);
  sheet.line(FRAME_X, midBottom, FRAME_X + FRAME_W, midBottom, 2);

  let sy = midTop + 20;
  sheet.text("SCORE BY PERIOD", FRAME_X + 14, sy, { size: 10, font: bold });
  sy += 18;
  const tableX = FRAME_X + 14;
  const tableW = rulesX - FRAME_X - 28;
  const columns = ["Team", ...input.periodLabels, "OT", "Final"];
  const teamColW = 150;
  const scoreColW = (tableW - teamColW) / (columns.length - 1);
  const headRowH = 24;
  const dataRowH = 34;

  for (let row = 0; row <= 3; row += 1) {
    const rowY = sy + (row === 0 ? 0 : headRowH + (row - 1) * dataRowH);
    sheet.line(tableX, rowY, tableX + tableW, rowY, 1);
  }
  let cx = tableX;
  for (let col = 0; col <= columns.length; col += 1) {
    sheet.line(cx, sy, cx, sy + headRowH + 2 * dataRowH, 1);
    cx += col === 0 ? teamColW : scoreColW;
  }
  columns.forEach((label, index) => {
    const x = tableX + (index === 0 ? teamColW / 2 : teamColW + (index - 0.5) * scoreColW);
    sheet.text(label.toUpperCase(), x, sy + 8, { size: 8, font: bold, align: "center" });
  });
  sheet.text(input.homeName, tableX + 6, sy + headRowH + 12, {
    size: 9,
    font: bold,
    maxWidth: teamColW - 12
  });
  sheet.text(input.awayName, tableX + 6, sy + headRowH + dataRowH + 12, {
    size: 9,
    font: bold,
    maxWidth: teamColW - 12
  });

  // officials + rules
  let ry = midTop + 20;
  sheet.text("GAME OFFICIALS", rulesX + 12, ry, { size: 10, font: bold });
  ry += 18;
  for (const label of ["Scorekeeper", "Clock", "Referee"]) {
    sheet.text(label.toUpperCase(), rulesX + 12, ry, { size: 7.5, font: bold });
    sheet.line(rulesX + 12, ry + 20, rulesX + rulesBoxW - 12, ry + 20, 1);
    ry += 30;
  }
  if (input.rules) {
    ry += 6;
    sheet.line(rulesX + 12, ry, rulesX + rulesBoxW - 12, ry, 1);
    ry += 14;
    sheet.text("LEAGUE RULES", rulesX + 12, ry, { size: 10, font: bold });
    ry += 16;
    const ruleLines: Array<[string, string]> = [
      ["Format", input.rules.format],
      ["Fouls", input.rules.fouls],
      ["Equal play", input.rules.equalPlay],
      ["Shot clock", input.rules.shotClock]
    ];
    for (const [label, value] of ruleLines) {
      sheet.text(label.toUpperCase(), rulesX + 12, ry, { size: 7.5, font: bold });
      sheet.text(value, rulesX + rulesBoxW - 12, ry, {
        size: 8,
        align: "right",
        maxWidth: rulesBoxW - 100
      });
      sheet.line(rulesX + 12, ry + 12, rulesX + rulesBoxW - 12, ry + 12, 0.5, LIGHT);
      ry += 18;
    }
    if (input.rules.notes) {
      ry += 2;
      sheet.paragraph(input.rules.notes, rulesX + 12, ry, rulesBoxW - 24, {
        size: 7.5,
        color: GRAY,
        maxLines: 3
      });
    }
  }

  drawSignoffFooter(sheet, midBottom, footerH, [
    { title: "Game Start", lines: ["Scheduled", "Actual"] },
    { title: "Officials Ready", lines: ["Scorekeeper", "Referee"] },
    { title: "Game Record", lines: ["Home book", "Away book"] }
  ]);
}

function drawStatsPage(
  sheet: Sheet,
  input: ScoresheetPdfInput,
  options: {
    pageNumber: number;
    pageLabel: string;
    teamName: string;
    opponentName: string;
    players: ScoresheetPdfPlayer[];
    rosterNote: string | null;
    signoffs: Array<{ title: string; lines: string[] }>;
  }
) {
  const { bold } = sheet.fonts;
  sheet.rect(FRAME_X, FRAME_Y, FRAME_W, FRAME_H, { border: 2 });

  // header
  const headerH = 108;
  const idBoxW = 240;
  const idBoxX = FRAME_X + FRAME_W - idBoxW;
  sheet.line(FRAME_X, FRAME_Y + headerH, FRAME_X + FRAME_W, FRAME_Y + headerH, 2);
  sheet.line(idBoxX, FRAME_Y, idBoxX, FRAME_Y + headerH, 2);

  let y = FRAME_Y + 16;
  sheet.text("ATHLETEVAULT - OFFICIAL SCORESHEET", FRAME_X + 14, y, { size: 8, font: bold });
  y += 12;
  sheet.text(options.pageLabel.toUpperCase(), FRAME_X + 14, y, { size: 20, font: bold });
  y += 30;
  const colW = (idBoxX - FRAME_X - 28 - 16) / 2;
  const headerLines: Array<[string, string]> = [
    ["Team", options.teamName],
    ["Opponent", options.opponentName],
    ...(input.leagueName ? ([["League", input.leagueName]] as Array<[string, string]>) : []),
    ["Date", input.dateLabel]
  ];
  headerLines.forEach((entry, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    sheetLine(sheet, entry[0], entry[1], FRAME_X + 14 + col * (colW + 16), y + row * 22, colW);
  });

  let iy = FRAME_Y + 16;
  sheet.text("GAME RECORD", idBoxX + 12, iy, { size: 8, font: bold });
  sheet.text(`PAGE ${options.pageNumber} OF 3`, idBoxX + idBoxW - 12, iy, {
    size: 8,
    font: bold,
    align: "right"
  });
  iy += 16;
  iy += sheet.paragraph(input.gameId, idBoxX + 12, iy, idBoxW - 24, {
    size: 9,
    font: sheet.fonts.mono
  });
  iy += 8;
  sheet.text(`Location: ${input.location}`, idBoxX + 12, iy, {
    size: 8,
    color: GRAY,
    maxWidth: idBoxW - 24
  });

  // roster table
  const footerH = 96;
  const tableTop = FRAME_Y + headerH + 14;
  const tableBottom = FRAME_Y + FRAME_H - footerH - 12;
  const tableX = FRAME_X + 14;
  const tableW = FRAME_W - 28;

  sheet.text(`${options.pageLabel.toUpperCase()} - ${options.teamName}`, tableX, tableTop, {
    size: 9,
    font: bold,
    maxWidth: tableW - 160
  });
  sheet.text(
    options.players.length ? `${options.players.length} ACTIVE PLAYERS` : "BLANK ROSTER",
    tableX + tableW,
    tableTop,
    { size: 8, font: bold, align: "right" }
  );
  if (options.rosterNote) {
    sheet.text(options.rosterNote, tableX, tableTop + 12, { size: 7.5, color: GRAY });
  }

  const gridTop = tableTop + (options.rosterNote ? 26 : 16);
  const jerseyW = 30;
  const nameW = 168;
  const notesW = 118;
  const statW = (tableW - jerseyW - nameW - notesW) / STAT_COLUMNS.length;
  const rowCount = Math.max(options.players.length, 12);
  const headRowH = 18;
  const rowH = Math.min(26, (tableBottom - gridTop - headRowH) / rowCount);

  const colEdges: number[] = [tableX, tableX + jerseyW, tableX + jerseyW + nameW];
  for (let index = 1; index <= STAT_COLUMNS.length; index += 1) {
    colEdges.push(tableX + jerseyW + nameW + index * statW);
  }
  colEdges.push(tableX + tableW);

  for (let row = 0; row <= rowCount + 1; row += 1) {
    const rowY = gridTop + (row === 0 ? 0 : headRowH + (row - 1) * rowH);
    sheet.line(tableX, rowY, tableX + tableW, rowY, row <= 1 ? 1 : 0.6);
  }
  for (const edge of colEdges) {
    sheet.line(edge, gridTop, edge, gridTop + headRowH + rowCount * rowH, 0.6);
  }

  const headerLabels = ["#", "Player", ...STAT_COLUMNS, "Notes"];
  headerLabels.forEach((label, index) => {
    const left = colEdges[index];
    const width = colEdges[index + 1] - left;
    const align = index === 1 || index === headerLabels.length - 1 ? "left" : "center";
    sheet.text(label.toUpperCase(), align === "left" ? left + 4 : left + width / 2, gridTop + 6, {
      size: 7,
      font: bold,
      align: align as "left" | "center"
    });
  });

  options.players.forEach((player, index) => {
    const rowY = gridTop + headRowH + index * rowH + (rowH - 8) / 2;
    sheet.text(player.jersey === null ? "" : String(player.jersey), tableX + jerseyW / 2, rowY, {
      size: 8,
      font: bold,
      align: "center"
    });
    const label = player.position ? `${player.name}  ${player.position}` : player.name;
    sheet.text(label, tableX + jerseyW + 4, rowY, {
      size: 8,
      font: bold,
      maxWidth: nameW - 8
    });
  });

  drawSignoffFooter(sheet, FRAME_Y + FRAME_H - footerH, footerH, options.signoffs);
}

function drawSignoffFooter(
  sheet: Sheet,
  top: number,
  height: number,
  blocks: Array<{ title: string; lines: string[] }>
) {
  const { bold } = sheet.fonts;
  sheet.line(FRAME_X, top, FRAME_X + FRAME_W, top, 2);
  const colW = FRAME_W / blocks.length;
  blocks.forEach((block, index) => {
    const x = FRAME_X + index * colW;
    if (index > 0) {
      sheet.line(x, top, x, top + height, 2);
    }
    let y = top + 16;
    sheet.text(block.title.toUpperCase(), x + 14, y, { size: 9, font: bold });
    y += 16;
    const lineW = colW - 28;
    for (const label of block.lines) {
      sheet.text(label.toUpperCase(), x + 14, y, { size: 7, font: bold, color: GRAY });
      sheet.line(x + 14, y + 16, x + 14 + lineW, y + 16, 1);
      y += 26;
    }
  });
}

function sheetLine(sheet: Sheet, label: string, value: string, x: number, y: number, width: number) {
  const labelW = 52;
  sheet.text(label.toUpperCase(), x, y, { size: 7.5, font: sheet.fonts.bold });
  sheet.text(value, x + labelW, y, { size: 9, maxWidth: width - labelW });
  sheet.line(x + labelW, y + 12, x + width, y + 12, 0.8, INK);
}
