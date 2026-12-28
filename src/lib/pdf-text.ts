import { readFile } from "node:fs/promises";
import path from "node:path";
import "regenerator-runtime/runtime"; // fontkit needs it to shape Malayalam, but does not bring it along
import fontkit from "@pdf-lib/fontkit";
import { StandardFonts, type PDFDocument, type PDFFont, type PDFPage, type RGB } from "pdf-lib";

// The fonts built into PDF readers have no Malayalam letters, so those are drawn with an embedded one.

const MALAYALAM = /[\u0d00-\u0d7f\u200c\u200d]+/;
// pdf-lib places letters by their width only, so fontkit need not work out finer positions. It fails on some of this font's.
const NO_POSITIONING = Object.fromEntries(["abvm", "blwm", "dist", "kern", "mark", "mkmk"].map((tag) => [tag, false]));
const graphemes = new Intl.Segmenter("ml", { granularity: "grapheme" });

/** Splits text into runs that each use one font. */
export function scriptRuns(text: string): { text: string; malayalam: boolean }[] {
  return text.split(new RegExp(`(${MALAYALAM.source})`)).filter(Boolean).map((t) => ({ text: t, malayalam: MALAYALAM.test(t) }));
}

/** The text, or as much of it as fits in `max` with "…" at the end. Never cuts a letter from its vowel sign. */
export function fitText(text: string, max: number, width: (s: string) => number): string {
  if (width(text) <= max) return text;
  const parts = [...graphemes.segment(text)].map((g) => g.segment);
  while (parts.length && width(`${parts.join("").trimEnd()}…`) > max) parts.pop();
  return `${parts.join("").trimEnd()}…`;
}

export type TextStyle = { size: number; bold?: boolean; color?: RGB; maxWidth?: number };

/** Returns a function that writes one line of text in any mix of Latin and Malayalam. */
export async function textWriter(pdf: PDFDocument) {
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const latin = new Set(regular.getCharacterSet());
  let malayalam: PDFFont | null = null;

  return async (page: PDFPage, value: unknown, x: number, y: number, { size, bold: heavy, color, maxWidth }: TextStyle) => {
    // A letter that neither font has becomes "?", because drawing it would fail.
    const text = [...String(value).normalize("NFC")].map((c) => (MALAYALAM.test(c) || latin.has(c.codePointAt(0)!) ? c : "?")).join("");
    if (MALAYALAM.test(text) && !malayalam) {
      pdf.registerFontkit(fontkit);
      malayalam = await pdf.embedFont(await readFile(path.join(process.cwd(), "src/assets/fonts/NotoSansMalayalam-Regular.ttf")), { subset: true, features: NO_POSITIONING });
    }
    const fontOf = (ml: boolean) => (ml ? malayalam! : heavy ? bold : regular);
    const width = (s: string) => scriptRuns(s).reduce((sum, r) => sum + fontOf(r.malayalam).widthOfTextAtSize(r.text, size), 0);
    for (const run of scriptRuns(maxWidth ? fitText(text, maxWidth, width) : text)) {
      const font = fontOf(run.malayalam);
      page.drawText(run.text, { x, y, size, font, color });
      x += font.widthOfTextAtSize(run.text, size);
    }
  };
}
