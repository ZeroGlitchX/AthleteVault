import "server-only";
import {
  PDFDocument,
  PDFFont,
  PDFPage,
  StandardFonts,
  rgb,
  type RGB
} from "pdf-lib";

// Small top-down drawing toolkit over pdf-lib for the printable documents.
// pdf-lib's origin is bottom-left; Sheet exposes top-based coordinates so
// layouts read like the HTML they mirror.

export const INK = rgb(0.067, 0.075, 0.094); // vault ink
export const RED = rgb(0.843, 0.098, 0.125); // vault red
export const GOLD = rgb(0.949, 0.714, 0.196);
export const GRAY = rgb(0.36, 0.39, 0.45);
export const LIGHT = rgb(0.9, 0.91, 0.93);
export const WHITE = rgb(1, 1, 1);

export type Fonts = {
  regular: PDFFont;
  bold: PDFFont;
  mono: PDFFont;
};

export async function createPdf() {
  const doc = await PDFDocument.create();
  const fonts: Fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    mono: await doc.embedFont(StandardFonts.Courier)
  };
  return { doc, fonts };
}

// Standard fonts encode WinAnsi only; scrub anything outside it so a stray
// emoji in a note can never crash document generation.
export function clean(value: string): string {
  return value
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/·/g, "·")
    .replace(/[^\x20-\x7e -ÿ]/g, "")
    .trim();
}

export type TextOptions = {
  size?: number;
  font?: PDFFont;
  color?: RGB;
  align?: "left" | "center" | "right";
  maxWidth?: number;
  charSpace?: number;
};

export class Sheet {
  readonly page: PDFPage;
  readonly fonts: Fonts;
  readonly width: number;
  readonly height: number;

  constructor(page: PDFPage, fonts: Fonts) {
    this.page = page;
    this.fonts = fonts;
    const size = page.getSize();
    this.width = size.width;
    this.height = size.height;
  }

  private ty(yTop: number, size = 0) {
    // Convert a top-based baseline-anchor y to pdf-lib's bottom-based y.
    return this.height - yTop - size;
  }

  text(value: string, x: number, yTop: number, options: TextOptions = {}) {
    const size = options.size ?? 10;
    const font = options.font ?? this.fonts.regular;
    let str = clean(value);
    if (options.maxWidth) {
      str = truncateToWidth(str, font, size, options.maxWidth);
    }
    const width = font.widthOfTextAtSize(str, size);
    let drawX = x;
    if (options.align === "center") drawX = x - width / 2;
    if (options.align === "right") drawX = x - width;
    this.page.drawText(str, {
      x: drawX,
      y: this.ty(yTop, size),
      size,
      font,
      color: options.color ?? INK
    });
    return width;
  }

  // Wraps and draws a paragraph; returns the height consumed.
  paragraph(
    value: string,
    x: number,
    yTop: number,
    width: number,
    options: TextOptions & { lineHeight?: number; maxLines?: number } = {}
  ) {
    const size = options.size ?? 9;
    const font = options.font ?? this.fonts.regular;
    const lineHeight = options.lineHeight ?? size * 1.35;
    const lines = wrapText(clean(value), font, size, width);
    const limited = options.maxLines ? lines.slice(0, options.maxLines) : lines;
    limited.forEach((line, index) => {
      this.page.drawText(line, {
        x,
        y: this.ty(yTop + index * lineHeight, size),
        size,
        font,
        color: options.color ?? INK
      });
    });
    return limited.length * lineHeight;
  }

  line(x1: number, y1: number, x2: number, y2: number, thickness = 1, color: RGB = INK) {
    this.page.drawLine({
      start: { x: x1, y: this.ty(y1) },
      end: { x: x2, y: this.ty(y2) },
      thickness,
      color
    });
  }

  rect(
    x: number,
    yTop: number,
    width: number,
    height: number,
    options: { border?: number; borderColor?: RGB; fill?: RGB } = {}
  ) {
    this.page.drawRectangle({
      x,
      y: this.ty(yTop) - height,
      width,
      height,
      borderWidth: options.border ?? 0,
      borderColor: options.borderColor ?? INK,
      color: options.fill
    });
  }

  circle(cx: number, cyTop: number, radius: number, fill: RGB) {
    this.page.drawCircle({ x: cx, y: this.ty(cyTop), size: radius, color: fill });
  }
}

export function truncateToWidth(
  value: string,
  font: PDFFont,
  size: number,
  maxWidth: number
) {
  if (font.widthOfTextAtSize(value, size) <= maxWidth) {
    return value;
  }
  let result = value;
  while (result.length > 1 && font.widthOfTextAtSize(`${result}...`, size) > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}...`;
}

export function wrapText(
  value: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length ? lines : [""];
}
