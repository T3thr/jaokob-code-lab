import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AA,
  AAA,
  auditContrast,
  BACKGROUNDS,
  CSS_VAR,
  colorMix,
  contrastRatio,
  FOREGROUNDS,
  relativeLuminance,
} from "./index.ts";

interface Tokens {
  color: Record<"light" | "dark", Record<string, string>>;
  colorMix: Record<string, { base: string; percent: Record<"light" | "dark", number> }>;
  spacingScalePx: number[];
  radiusPx: Record<string, number>;
  font: Record<string, string>;
  motion: { ease: string; durationMs: Record<string, number>; staggerMs: number; risePx: number };
  elevation: Record<"light" | "dark", Record<string, string>>;
}

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const tokens = JSON.parse(read("../tokens.json")) as Tokens;
const designSystem = read("../../../docs/design-system/DESIGN_SYSTEM.md");

describe("contrastRatio (WCAG 2.1)", () => {
  it("spans 1:1 to 21:1 and ignores argument order", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBe(21);
    expect(contrastRatio("#7F7F7F", "#7F7F7F")).toBe(1);
    expect(contrastRatio("#1B4B72", "#FFFFFF")).toBe(contrastRatio("#FFFFFF", "#1B4B72"));
  });

  it("matches published reference values", () => {
    expect(contrastRatio("#767676", "#FFFFFF")).toBeCloseTo(4.54, 2);
    expect(contrastRatio("#1B4B72", "#FFFFFF")).toBeCloseTo(9.15, 2);
    expect(relativeLuminance("#FFFFFF")).toBe(1);
    expect(relativeLuminance("#000000")).toBe(0);
  });

  it("accepts either hex case and rejects anything but #RRGGBB", () => {
    expect(contrastRatio("#ffffff", "#000000")).toBe(21);
    for (const bad of ["#FFF", "FFFFFF", "#GGGGGG", "red", "", "#FFFFFF80"]) {
      expect(() => relativeLuminance(bad)).toThrow(/expected #RRGGBB/);
    }
  });
});

describe("auditContrast", () => {
  const base = { bgCanvas: "#FFFFFF", bgSurface: "#FFFFFF", bgRaised: "#FFFFFF" };
  const passing = Object.fromEntries(FOREGROUNDS.map((fg) => [fg, "#000000"]));
  const mode: Record<string, string> = {
    ...base,
    ...passing,
    accentPrimary: "#1B4B72",
    onAccent: "#FFFFFF",
  };

  it("checks every foreground on every background plus the button label, per mode", () => {
    const rows = auditContrast({ light: mode, dark: mode });
    expect(rows).toHaveLength(2 * (FOREGROUNDS.length * BACKGROUNDS.length + 1));
    expect(rows.every((r) => r.pass)).toBe(true);
    expect(rows.filter((r) => r.foreground === "textPrimary").every((r) => r.minimum === AAA)).toBe(
      true,
    );
  });

  it("fails a pair that rounds to 4.50 but is really below 4.5", () => {
    const rows = auditContrast({ light: { ...mode, textMuted: "#70749C" }, dark: mode });
    const row = rows.find((r) => r.mode === "light" && r.foreground === "textMuted");
    expect(row?.ratio).toBe(4.5);
    expect(row?.pass).toBe(false);
  });

  it("holds textPrimary to AAA even when it clears AA", () => {
    const rows = auditContrast({ light: { ...mode, textPrimary: "#666666" }, dark: mode });
    const row = rows.find((r) => r.mode === "light" && r.foreground === "textPrimary");
    expect(row?.ratio).toBeGreaterThan(AA);
    expect(row?.pass).toBe(false);
  });

  it("names the missing token instead of computing with undefined", () => {
    const { textMuted: _, ...missing } = mode;
    expect(() => auditContrast({ light: missing, dark: mode })).toThrow(
      "tokens.color.light.textMuted is missing",
    );
    expect(() => auditContrast({ light: mode })).toThrow("tokens.color.dark is missing");
  });
});

describe("tokens.json", () => {
  it("passes every required WCAG pair in both modes (AA 4.5, AAA 7 for text-primary)", () => {
    const failures = auditContrast(tokens.color).filter((r) => !r.pass);
    expect(failures).toEqual([]);
  });

  it("maps every color and colorMix key to a CSS variable", () => {
    for (const key of [...Object.keys(tokens.color.light), ...Object.keys(tokens.colorMix)]) {
      expect(CSS_VAR[key], key).toMatch(/^--color-/);
    }
    expect(Object.keys(tokens.color.dark)).toEqual(Object.keys(tokens.color.light));
  });
});

describe("tokens.json is a faithful copy of DESIGN_SYSTEM.md §2", () => {
  it("matches every --color-* row of the §2.1 table in both modes", () => {
    const rows = [
      ...designSystem.matchAll(/^\| `(--color-[a-z-]+)` \| `([^`]+)` \|[^|]*\| `([^`]+)` \|/gm),
    ];
    expect(rows).toHaveLength(18);
    const byVar = Object.fromEntries(Object.entries(CSS_VAR).map(([key, name]) => [name, key]));
    for (const [, name, light, dark] of rows) {
      const key = byVar[name as string] as string;
      const mix = tokens.colorMix[key];
      const actual = mix
        ? [
            colorMix(tokens.color.light[mix.base] as string, mix.percent.light),
            colorMix(tokens.color.dark[mix.base] as string, mix.percent.dark),
          ]
        : [tokens.color.light[key], tokens.color.dark[key]];
      expect(actual, name).toEqual([light, dark]);
    }
  });

  it("matches the §2.2 tokens.json example and the button label colors", () => {
    const example = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(designSystem)?.[1] ?? "{}");
    expect(tokens.color.light).toMatchObject(example.color.light);
    expect(tokens.color.dark).toMatchObject(example.color.dark);
    const labels = [...designSystem.matchAll(/กับตัวอักษร `(#[0-9A-F]{6})`/g)].map((m) => m[1]);
    expect(labels).toEqual([tokens.color.light.onAccent, tokens.color.dark.onAccent]);
  });

  it("matches spacing, radii, fonts, motion and elevation from §2.2–§2.5", () => {
    const scale = /สเกลมาตรฐาน: `([\d, ]+) px`/.exec(designSystem)?.[1];
    expect(scale?.split(", ").map(Number)).toEqual(tokens.spacingScalePx);
    const radii = [...designSystem.matchAll(/`(\d+) px` \(`--radius-(\w+)`\)/g)];
    expect(Object.fromEntries(radii.map(([, px, name]) => [name, Number(px)]))).toEqual(
      tokens.radiusPx,
    );
    for (const [name, key] of [
      ["sans", "sans"],
      ["thai-looped", "thaiLooped"],
      ["mono", "mono"],
    ]) {
      expect(designSystem).toContain(`--font-${name}: ${tokens.font[key as string]};`);
    }
    expect(designSystem).toContain(`**\`${tokens.motion.ease}\`**`);
    const { press, popover, drawer } = tokens.motion.durationMs;
    expect(designSystem).toContain(
      `Hover/Press/Toggle \`${press}ms\` · Popover/Menu/Tooltip \`${popover}ms\` · Drawer/Bottom Sheet/Stage Entrance \`${drawer}ms\``,
    );
    expect(designSystem).toContain(`ไม่เกิน \`${tokens.motion.staggerMs}ms\``);
    expect(designSystem).toContain(`ระยะลอยขึ้น \`${tokens.motion.risePx}px\``);
    for (const shadow of [
      tokens.elevation.light.card,
      tokens.elevation.light.popover,
      tokens.elevation.dark.activeRow,
    ]) {
      expect(designSystem).toContain(`\`${shadow}\``);
    }
  });
});
