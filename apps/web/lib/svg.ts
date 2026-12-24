// What every hand-drawn SVG shares: token paints and text measured in columns. No "use client", so
// server components can call it too.

/** SVG paints: design tokens only, so every diagram follows the light and dark themes. */
export const paint = {
  ink: "var(--color-text-primary)",
  soft: "var(--color-text-secondary)",
  muted: "var(--color-text-muted)",
  surface: "var(--color-bg-surface)",
  raised: "var(--color-bg-raised)",
  deepest: "var(--color-bg-deepest)",
  line: "var(--color-border-strong)",
  accent: "var(--color-accent-primary)",
  tint: "var(--color-accent-tint)",
  high: "var(--color-voltage-high)",
  low: "var(--color-voltage-low)",
  pass: "var(--color-semantic-pass)",
  warn: "var(--color-semantic-warn)",
  error: "var(--color-semantic-error)",
};

/** One column of 14-unit JetBrains Mono; Thai base letters come out no wider. */
export const COLUMN = 8.4;
const GRAPHEMES = new Intl.Segmenter("th", { granularity: "grapheme" });
const WORDS = new Intl.Segmenter("th", { granularity: "word" });
/** Columns a text takes: Thai vowels and tone marks stacked on a letter take none. */
export const columnsOf = (text: string) => [...text.replace(/\p{Mn}/gu, "")].length;

/** The text cut to `width` units, only ever between whole letters with their marks. */
export function clip(text: string, width: number): string {
  const room = Math.floor(width / COLUMN);
  if (columnsOf(text) <= room) return text;
  let kept = "";
  for (const { segment } of GRAPHEMES.segment(text)) {
    if (columnsOf(kept + segment) > room - 1) break;
    kept += segment;
  }
  return `${kept}…`;
}

/** What a line may break between: anything spaced apart, and the words of Thai, which has no spaces. */
function pieces(text: string): string[] {
  return text
    .trim()
    .replace(/\s+/g, " ")
    .split(/(?<= )/)
    .flatMap((token) => {
      if (!/\p{Script=Thai}/u.test(token)) return [token];
      const words: string[] = [];
      for (const { segment, isWordLike } of WORDS.segment(token)) {
        const last = words.at(-1);
        // Closing punctuation and ๆ stay with the word before, an opening bracket with the word after.
        const opens = /^[([{“‘]$/.test(segment);
        if (last !== undefined && !opens && (!isWordLike || segment === "ๆ" || /[([{“‘]$/.test(last)))
          words[words.length - 1] = last + segment;
        else words.push(segment);
      }
      return words;
    });
}

/** Whether the text wraps to `width` units without cutting a word. */
export const wrapsWhole = (text: string, width: number) =>
  pieces(text).every((piece) => columnsOf(piece.trimEnd()) <= Math.floor(width / COLUMN));

/** The whole text in lines of at most `width` units. A word longer than a line breaks between graphemes. */
export function wrap(text: string, width: number): string[] {
  const room = Math.max(1, Math.floor(width / COLUMN));
  const lines = [""];
  const put = (piece: string) => {
    const line = (lines.at(-1) ?? "") + piece;
    if (columnsOf(line.trimEnd()) <= room) lines[lines.length - 1] = line;
    else lines.push(piece);
  };
  for (const piece of pieces(text))
    if (columnsOf(piece.trimEnd()) <= room) put(piece);
    else for (const { segment } of GRAPHEMES.segment(piece)) put(segment);
  return lines.map((line) => line.trim()).filter(Boolean);
}

/** The first free lane for each [from, to] span, so spans that overlap never share one. */
export function lanes(spans: readonly (readonly [number, number])[]): number[] {
  const taken: (readonly [number, number])[][] = [];
  return spans.map((span) => {
    const free = taken.findIndex((lane) => lane.every(([from, to]) => span[1] < from || span[0] > to));
    const lane = free < 0 ? taken.length : free;
    taken[lane] = [...(taken[lane] ?? []), span];
    return lane;
  });
}
