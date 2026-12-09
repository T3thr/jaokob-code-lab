// WCAG 2.1 contrast policy and CSS variable names for tokens.json (DESIGN_SYSTEM.md §2.1, §5.2).

export type Mode = "light" | "dark";
export const MODES: readonly Mode[] = ["light", "dark"];
export type ModeColors = Readonly<Record<string, string>>;

export const AA = 4.5;
export const AAA = 7;
export const BACKGROUNDS = ["bgCanvas", "bgSurface", "bgRaised"] as const;
/** Foregrounds that must read on every background; textPrimary needs AAA. */
export const FOREGROUNDS = [
  "textPrimary",
  "textSecondary",
  "textMuted",
  "accentPrimary",
  "accentInk",
  "pass",
  "warn",
  "error",
  "voltageHigh",
  "voltageLow",
] as const;

/** tokens.json key → CSS custom property, as named in the DESIGN_SYSTEM.md §2.1 table. */
export const CSS_VAR: Readonly<Record<string, string>> = {
  bgDeepest: "--color-bg-deepest",
  bgCanvas: "--color-bg-canvas",
  bgSurface: "--color-bg-surface",
  bgRaised: "--color-bg-raised",
  textPrimary: "--color-text-primary",
  textSecondary: "--color-text-secondary",
  textMuted: "--color-text-muted",
  borderSubtle: "--color-border-subtle",
  borderHairline: "--color-border-hairline",
  borderStrong: "--color-border-strong",
  accentPrimary: "--color-accent-primary",
  accentInk: "--color-accent-ink",
  accentTint: "--color-accent-tint",
  onAccent: "--color-text-on-accent",
  pass: "--color-semantic-pass",
  warn: "--color-semantic-warn",
  error: "--color-semantic-error",
  voltageHigh: "--color-voltage-high",
  voltageLow: "--color-voltage-low",
};

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

function channel(value: number): number {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2.1 relative luminance of a #RRGGBB color. */
export function relativeLuminance(hex: string): number {
  if (!HEX_RE.test(hex)) throw new Error(`expected #RRGGBB, got ${JSON.stringify(hex)}`);
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 0xff) + 0.0722 * channel(n & 0xff);
}

/** WCAG 2.1 contrast ratio, 1 to 21, order-independent. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

export interface ContrastRow {
  mode: Mode;
  foreground: string;
  background: string;
  ratio: number;
  minimum: number;
  pass: boolean;
}

/** Every required pair for both modes; `pass` uses the unrounded ratio, `ratio` is rounded to 0.01. */
export function auditContrast(color: Readonly<Record<string, ModeColors>>): ContrastRow[] {
  const rows: ContrastRow[] = [];
  for (const mode of MODES) {
    const colors = color[mode];
    if (!colors) throw new Error(`tokens.color.${mode} is missing`);
    const pick = (key: string) => {
      const hex = colors[key];
      if (hex === undefined) throw new Error(`tokens.color.${mode}.${key} is missing`);
      return hex;
    };
    const add = (foreground: string, background: string, minimum: number) => {
      const raw = contrastRatio(pick(foreground), pick(background));
      rows.push({
        mode,
        foreground,
        background,
        ratio: Math.round(raw * 100) / 100,
        minimum,
        pass: raw >= minimum,
      });
    };
    for (const fg of FOREGROUNDS) {
      for (const bg of BACKGROUNDS) add(fg, bg, fg === "textPrimary" ? AAA : AA);
    }
    add("onAccent", "accentPrimary", AA); // primary button label
  }
  return rows;
}

/** CSS value for a colorMix token, matching the DESIGN_SYSTEM.md §2.1 spelling. */
export function colorMix(baseHex: string, percent: number): string {
  return `color-mix(in srgb, ${baseHex} ${percent}%, transparent)`;
}
