import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REPO_ROOT } from "../lib/docs.mjs";
import { makeTree } from "./helpers.mjs";

/** Runs the real Biome config on one probe file; returns the 1-based lines the GritQL plugins flag. */
function lint(name, lines) {
  // Biome skips plugins for stdin input, so the probe lives briefly inside the repo where biome.json applies.
  const dir = makeTree({ [name]: `${lines.join("\n")}\n` }, join(REPO_ROOT, "tools"));
  const result = spawnSync(
    join(REPO_ROOT, "node_modules/.bin/biome"),
    ["lint", "--max-diagnostics=200", join(dir, name)],
    { cwd: REPO_ROOT, encoding: "utf8" },
  );
  const out = `${result.stdout}${result.stderr}`;
  const flagged = [...out.matchAll(new RegExp(`${name}:(\\d+):\\d+ plugin`, "g"))].map((m) =>
    Number(m[1]),
  );
  return { out, flagged: [...new Set(flagged)].sort((a, b) => a - b) };
}

const linesOf = (cases) => cases.map(([line]) => line);
const allLines = (cases) => cases.map((_, i) => i + 1);

const BAD_TSX = [
  ['export const a = "bg-linear-to-r from-purple-500";', "hue gradient"],
  ['export const a = "text-transparent bg-clip-text";', "gradient text"],
  ['export const a = "shadow-[0_0_24px]";', "glow or colored shadow"],
  ['export const a = "shadow-blue-500/50";', "glow or colored shadow"],
  ['export const a = "blur-3xl";', "blur blobs"],
  ['export const a = "animate-pulse";', "banned motion class"],
  ['export const a = "hover:scale-105";', "banned motion class"],
  ['export const a = "transition-all";', "banned motion class"],
  ['export const a = "font-bold";', "weights stay 400-600"],
  ['export const a = "font-[800]";', "weights stay 400-600"],
  ['export const a = "tracking-widest";', "weights stay 400-600"],
  ['export const a = "p-[15px]";', "4 px grid"],
  ['export const a = "p-[35px]";', "4 px grid"],
  ['export const a = "mt-[-13px]";', "4 px grid"],
  ['export const a = "p-[4.5px]";', "4 px grid"],
  ["export const a = () => <span>Settings ⚙</span>;", "emoji are banned"],
  ['export const a = "Launch 🚀";', "emoji are banned"],
  [String.raw`export const a = "\\tfrac{1}{2}";`, "zero-LaTeX"],
  ['export const a = "ค่าความต้านทาน — 220 Ω";', "no Em Dash"],
  ["export const a = () => <p>Ohm law: $I = V/R$</p>;", "zero-dollar"],
  ['export const a = () => <abbr title="$5">price</abbr>;', "zero-dollar"],
];

const GOOD_TSX = [
  'export const a = "font-medium font-[600] not-italic p-[16px] mt-[-8px] p-[0px] h-[44px]";',
  'export const a = "transition-colors duration-150 active:scale-[0.98] shadow-sm shadow-black/5";',
  "export const a = () => <span>I = V ÷ R → 5.91 mA · C ↔ Python · © 2026 · #1 *</span>;",
  // biome-ignore lint/suspicious/noTemplateCurlyInString: probe source text, the interpolation belongs to the linted file
  "export const a = (price) => `${price} USD`;",
  'export const a = "Ohm law — an English aside";',
  String.raw`export const a = "line\nbreak and tab\t";`,
];

const BAD_CSS = [
  [".a { transition: all 150ms; }", "transition: all is banned"],
  [".a { font-weight: 800; }", "font weights stay 400-600"],
  [".a { font-style: italic; }", "italic is banned"],
  [".a { background: linear-gradient(red, blue); }", "gradients are banned"],
  [".a { box-shadow: 0 0 12px rgba(90, 169, 230, 0.6); }", "glow shadows"],
  [".a { filter: drop-shadow(0 0 8px #5aa9e6); }", "glow shadows"],
  [".a { text-shadow: 0 0 4px #ffffff; }", "glow shadows"],
];

const GOOD_CSS = [
  ".a { transition: opacity 150ms; font-weight: 600; }",
  ".a { box-shadow: 0 1px 2px rgba(28, 25, 21, 0.05), 0 0 0 1px var(--color-border-hairline); }",
  ".a { box-shadow: inset 0 1px 0 rgba(236, 239, 244, 0.1); }",
];

describe("Biome GritQL /unslop + zero-LaTeX + zero-dollar rules", () => {
  it("flags every banned JSX/TS line with its rule message", () => {
    const { flagged, out } = lint("bad.tsx", linesOf(BAD_TSX));
    expect(flagged).toEqual(allLines(BAD_TSX));
    for (const [, message] of BAD_TSX) expect(out).toContain(message);
  });

  it("accepts on-grid, neutral, Unicode-symbol and template-interpolated code", () => {
    expect(lint("good.tsx", GOOD_TSX).flagged).toEqual([]);
  });

  it("flags every banned stylesheet declaration", () => {
    const { flagged, out } = lint("bad.css", linesOf(BAD_CSS));
    expect(flagged).toEqual(allLines(BAD_CSS));
    for (const [, message] of BAD_CSS) expect(out).toContain(message);
  });

  it("accepts named transitions, small neutral shadows and hairline rings", () => {
    expect(lint("good.css", GOOD_CSS).flagged).toEqual([]);
  });
});

const BAD_ICONS = [
  ["export const a = () => <CpuIcon size={20} strokeWidth={1.5} />;", "size={16} or size={18}"],
  ["export const a = () => <CpuIcon size={16} />;", "strokeWidth={1.5}"],
  ["export const a = () => <XIcon strokeWidth={2} size={18} />;", "strokeWidth={1.5}"],
  ["export const a = () => <XIcon size={24} strokeWidth={1.5} className='x'></XIcon>;", "or size={18}"],
  ["export const a = () => <PlayIcon size={ICON} strokeWidth={1.5} />;", "size={16} or size={18}"],
  ['import { Cpu } from "lucide-react";', "by their *Icon name"],
  ['import { CpuIcon as Chip } from "lucide-react";', "by their *Icon name"],
  ['import * as Lucide from "lucide-react";', "not as a namespace"],
];

const GOOD_ICONS = [
  'import { CpuIcon, XIcon, Check as CheckIcon, type LucideProps } from "lucide-react";',
  "export const a = () => <CpuIcon size={16} strokeWidth={1.5} aria-hidden />;",
  "export const b = () => <XIcon aria-hidden strokeWidth={1.5} size={18} />;",
  "export const c = () => <CheckIcon size={18} strokeWidth={1.5}></CheckIcon>;",
  // Components without the reserved *Icon suffix and other packages are out of scope.
  'import { Cpu } from "./parts";',
  "export const d = () => <Cpu size={24} />;",
  "export const e = () => <Icon size={24} />;",
];

describe("Lucide icon spec: 16 or 18 px, strokeWidth 1.5, *Icon imports (DESIGN_SYSTEM.md §2.5)", () => {
  it("flags every off-spec size, stroke and import form", () => {
    const { flagged, out } = lint("bad-icons.tsx", linesOf(BAD_ICONS));
    expect(flagged).toEqual(allLines(BAD_ICONS));
    for (const [, message] of BAD_ICONS) expect(out).toContain(message);
  });

  it("accepts on-spec icons, named and type imports, and components outside the *Icon convention", () => {
    expect(lint("good-icons.tsx", GOOD_ICONS).flagged).toEqual([]);
  });
});
