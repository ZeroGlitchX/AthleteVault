import "server-only";
import { Sheet, createPdf, GRAY, INK, LIGHT, RED, WHITE, wrapText } from "@/lib/pdf/doc";
import type { Fonts } from "@/lib/pdf/doc";
import type { PDFDocument } from "pdf-lib";

// Letter portrait, mirroring the coach's printable pre-game summary: signal
// row, availability, selected lineup, rotation notes, practice priorities.

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 40;
const CONTENT_W = PAGE_W - MARGIN * 2;

export type PregamePdfInput = {
  teamName: string;
  contextLine: string;
  coachName: string;
  hasGame: boolean;
  opponent: string;
  tipoff: string;
  location: string;
  planLabel: string;
  availability: {
    readyCount: number;
    flagged: Array<{ jersey: number | null; name: string; status: string; notes: string | null }>;
  };
  lineup: Array<{ jersey: number | null; name: string; position: string | null }>;
  lineupSavedLabel: string;
  rotationEyebrow: string;
  rotationFocus: string | null;
  reasons: Array<{ label: string; body: string }>;
  opponentNotes: string | null;
  practiceEyebrow: string;
  drills: Array<{ minutes: number; title: string; body: string }>;
};

class Flow {
  sheet: Sheet;
  y: number;
  private readonly doc: PDFDocument;
  private readonly fonts: Fonts;
  private readonly input: PregamePdfInput;

  constructor(doc: PDFDocument, fonts: Fonts, input: PregamePdfInput) {
    this.doc = doc;
    this.fonts = fonts;
    this.input = input;
    this.sheet = new Sheet(doc.addPage([PAGE_W, PAGE_H]), fonts);
    this.y = MARGIN;
  }

  ensure(height: number) {
    if (this.y + height > PAGE_H - MARGIN - 24) {
      drawFooter(this.sheet);
      this.sheet = new Sheet(this.doc.addPage([PAGE_W, PAGE_H]), this.fonts);
      this.y = MARGIN;
      this.sheet.text(
        `${this.input.teamName} - Pre-Game Summary (continued)`,
        MARGIN,
        this.y,
        { size: 8, font: this.fonts.bold, color: GRAY }
      );
      this.y += 22;
    }
  }
}

export async function buildPregamePdf(input: PregamePdfInput): Promise<Uint8Array> {
  const { doc, fonts } = await createPdf();
  doc.setTitle(`Pre-Game Summary - ${input.teamName}`);
  const flow = new Flow(doc, fonts, input);
  const { bold, regular } = fonts;

  // ---- header
  let { sheet, y } = flow;
  sheet.text("ATHLETEVAULT - PRE-GAME SUMMARY", MARGIN, y, {
    size: 8,
    font: bold,
    color: RED
  });
  y += 16;
  sheet.text(input.teamName.toUpperCase(), MARGIN, y, {
    size: 23,
    font: bold,
    maxWidth: CONTENT_W - 130
  });
  const coachLabel = `COACH ${input.coachName.toUpperCase()}`;
  const coachW = bold.widthOfTextAtSize(coachLabel, 8) + 20;
  sheet.rect(MARGIN + CONTENT_W - coachW, y - 2, coachW, 22, { border: 1, borderColor: GRAY });
  sheet.text(coachLabel, MARGIN + CONTENT_W - coachW / 2, y + 5, {
    size: 8,
    font: bold,
    align: "center",
    color: GRAY
  });
  y += 26;
  sheet.text(input.contextLine, MARGIN, y, { size: 9, font: bold, color: GRAY, maxWidth: CONTENT_W });
  y += 14;
  sheet.line(MARGIN, y, MARGIN + CONTENT_W, y, 3);
  y += 16;

  if (!input.hasGame) {
    sheet.paragraph(
      "No upcoming unscored game is available for pre-game planning. Schedule a game to generate a summary.",
      MARGIN,
      y,
      CONTENT_W,
      { size: 10, font: bold }
    );
    drawFooter(sheet);
    return doc.save();
  }

  // ---- signal row
  const signals: Array<[string, string]> = [
    ["Opponent", input.opponent],
    ["Tipoff", input.tipoff],
    ["Location", input.location],
    ["Plan", input.planLabel]
  ];
  const gap = 8;
  const boxW = (CONTENT_W - gap * 3) / 4;
  const boxH = 44;
  signals.forEach(([label, value], index) => {
    const x = MARGIN + index * (boxW + gap);
    sheet.rect(x, y, boxW, boxH, { border: 1, borderColor: LIGHT });
    sheet.text(label.toUpperCase(), x + 8, y + 9, { size: 6.5, font: bold, color: GRAY });
    sheet.paragraph(value, x + 8, y + 21, boxW - 16, {
      size: 8.5,
      font: bold,
      maxLines: 2,
      lineHeight: 10
    });
  });
  y += boxH + 14;
  flow.y = y;

  // ---- availability
  const flagged = input.availability.flagged;
  section(
    flow,
    "Availability",
    `${input.availability.readyCount} ready - ${flagged.length} flagged`,
    (f, innerY) => {
      let cy = innerY;
      if (!flagged.length) {
        cy += f.sheet.paragraph("All active players are marked available.", MARGIN + 14, cy, CONTENT_W - 28, {
          size: 9,
          font: f.sheet.fonts.regular,
          color: GRAY
        });
        return cy + 4;
      }
      for (const player of flagged) {
        const title = `#${player.jersey ?? "--"} ${player.name}`;
        f.sheet.text(title, MARGIN + 14, cy, { size: 9.5, font: bold, maxWidth: CONTENT_W - 130 });
        f.sheet.text(player.status.toUpperCase(), MARGIN + CONTENT_W - 14, cy, {
          size: 7.5,
          font: bold,
          align: "right",
          color: RED
        });
        cy += 13;
        if (player.notes) {
          cy += f.sheet.paragraph(player.notes, MARGIN + 14, cy, CONTENT_W - 28, {
            size: 8.5,
            color: GRAY,
            maxLines: 2
          });
          cy += 2;
        }
        cy += 5;
      }
      return cy;
    },
    measureAvailability(flagged, regular)
  );

  // ---- selected lineup
  section(
    flow,
    "Selected Lineup",
    input.lineupSavedLabel,
    (f, innerY) => {
      let cy = innerY;
      if (input.lineup.length !== 5) {
        cy += f.sheet.paragraph("No five-player lineup has been saved for this game.", MARGIN + 14, cy, CONTENT_W - 28, {
          size: 9,
          color: GRAY
        });
        return cy + 4;
      }
      const cellW = (CONTENT_W - 28) / 5;
      input.lineup.forEach((player, index) => {
        const cx = MARGIN + 14 + index * cellW + cellW / 2;
        f.sheet.circle(cx, cy + 12, 12, INK);
        f.sheet.text(player.jersey === null ? "--" : String(player.jersey), cx, cy + 8, {
          size: 9,
          font: bold,
          align: "center",
          color: WHITE
        });
        f.sheet.text(player.name, cx, cy + 30, {
          size: 7.5,
          font: bold,
          align: "center",
          maxWidth: cellW - 6
        });
        f.sheet.text((player.position ?? "Flex").toUpperCase(), cx, cy + 41, {
          size: 6.5,
          align: "center",
          color: GRAY
        });
      });
      return cy + 54;
    },
    input.lineup.length === 5 ? 60 : 20
  );

  // ---- rotation notes
  const reasonHeights = input.reasons.map(
    (reason) => 12 + wrapText(reason.body, regular, 8.5, CONTENT_W - 40).length * 11.5 + 8
  );
  const rotationHeight =
    (input.rotationFocus ? wrapText(input.rotationFocus, regular, 9, CONTENT_W - 28).length * 12 + 6 : 0) +
    reasonHeights.reduce((total, height) => total + height, 0) +
    (input.opponentNotes ? wrapText(input.opponentNotes, regular, 8.5, CONTENT_W - 44).length * 11.5 + 20 : 0) +
    8;
  section(
    flow,
    "Rotation Notes",
    input.rotationEyebrow,
    (f, innerY) => {
      let cy = innerY;
      if (input.rotationFocus) {
        cy += f.sheet.paragraph(input.rotationFocus, MARGIN + 14, cy, CONTENT_W - 28, {
          size: 9,
          font: bold
        });
        cy += 6;
      }
      for (const reason of input.reasons) {
        f.sheet.rect(MARGIN + 14, cy - 2, 3, 12 + wrapText(reason.body, regular, 8.5, CONTENT_W - 40).length * 11.5, {
          fill: RED
        });
        f.sheet.text(reason.label.toUpperCase(), MARGIN + 24, cy, { size: 7.5, font: bold, color: GRAY });
        cy += 12;
        cy += f.sheet.paragraph(reason.body, MARGIN + 24, cy, CONTENT_W - 40, { size: 8.5 });
        cy += 8;
      }
      if (input.opponentNotes) {
        const noteLines = wrapText(input.opponentNotes, regular, 8.5, CONTENT_W - 44);
        const noteH = noteLines.length * 11.5 + 14;
        f.sheet.rect(MARGIN + 14, cy, CONTENT_W - 28, noteH, { fill: LIGHT });
        f.sheet.text("OPPONENT NOTE", MARGIN + 22, cy + 8, { size: 7, font: bold, color: GRAY });
        f.sheet.paragraph(input.opponentNotes, MARGIN + 22, cy + 19, CONTENT_W - 44, { size: 8.5 });
        cy += noteH + 4;
      }
      return cy;
    },
    rotationHeight
  );

  // ---- practice priorities
  const drillHeights = input.drills.map(
    (drill) => 12 + wrapText(drill.body, regular, 8.5, CONTENT_W - 90).length * 11.5 + 10
  );
  section(
    flow,
    "Practice Priorities",
    input.practiceEyebrow,
    (f, innerY) => {
      let cy = innerY;
      if (!input.drills.length) {
        cy += f.sheet.paragraph("No practice plan is available.", MARGIN + 14, cy, CONTENT_W - 28, {
          size: 9,
          color: GRAY
        });
        return cy + 4;
      }
      input.drills.forEach((drill, index) => {
        if (index > 0) {
          f.sheet.line(MARGIN + 14, cy - 5, MARGIN + CONTENT_W - 14, cy - 5, 0.5, LIGHT);
        }
        f.sheet.text(`${drill.minutes}m`, MARGIN + 14, cy, { size: 10, font: bold, color: RED });
        f.sheet.text(drill.title, MARGIN + 60, cy, {
          size: 9.5,
          font: bold,
          maxWidth: CONTENT_W - 90
        });
        cy += 13;
        cy += f.sheet.paragraph(drill.body, MARGIN + 60, cy, CONTENT_W - 90, { size: 8.5, color: GRAY });
        cy += 10;
      });
      return cy;
    },
    drillHeights.reduce((total, height) => total + height, 10)
  );

  drawFooter(flow.sheet);
  return doc.save();
}

function measureAvailability(
  flagged: PregamePdfInput["availability"]["flagged"],
  regular: Fonts["regular"]
) {
  if (!flagged.length) {
    return 20;
  }
  return flagged.reduce(
    (total, player) =>
      total +
      18 +
      (player.notes ? wrapText(player.notes, regular, 8.5, CONTENT_W - 28).slice(0, 2).length * 11.5 + 4 : 0),
    0
  );
}

function section(
  flow: Flow,
  title: string,
  eyebrow: string,
  render: (flow: Flow, innerY: number) => number,
  estimatedContentHeight: number
) {
  const headerH = 40;
  flow.ensure(headerH + estimatedContentHeight + 26);
  const sheet = flow.sheet;
  const startY = flow.y;
  sheet.text(eyebrow.toUpperCase(), MARGIN + 14, startY + 12, {
    size: 7.5,
    font: sheet.fonts.bold,
    color: RED,
    maxWidth: CONTENT_W - 28
  });
  sheet.text(title, MARGIN + 14, startY + 24, { size: 13, font: sheet.fonts.bold });
  const endY = render(flow, startY + headerH + 4);
  sheet.rect(MARGIN, startY, CONTENT_W, endY - startY + 10, { border: 1, borderColor: LIGHT });
  flow.y = endY + 24;
}

function drawFooter(sheet: Sheet) {
  const y = PAGE_H - MARGIN + 6;
  sheet.line(MARGIN, y - 12, MARGIN + CONTENT_W, y - 12, 0.5, LIGHT);
  sheet.text(
    "Coach decisions are snapshots and do not change when recommendations are regenerated.",
    MARGIN,
    y,
    { size: 7, color: GRAY }
  );
  sheet.text("For coach and team staff use", MARGIN + CONTENT_W, y, {
    size: 7,
    color: GRAY,
    align: "right"
  });
}
