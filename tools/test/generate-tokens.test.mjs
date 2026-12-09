import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildTokenArtifacts } from "../docs/generate-tokens.mjs";
import { REPO_ROOT } from "../lib/docs.mjs";
import { makeTree, runScript } from "./helpers.mjs";

const SCRIPT = "tools/docs/generate-tokens.mjs";
const TOKENS_REL = "packages/design-tokens/tokens.json";
const realTokens = readFileSync(join(REPO_ROOT, TOKENS_REL), "utf8");
const dist = (root, name) => join(root, "packages/design-tokens/dist", name);

describe("generate-tokens", () => {
  it("emits light/dark custom properties, the Fumadocs bridge and a Tailwind @theme", () => {
    const css = buildTokenArtifacts(realTokens)["tokens.css"];
    const [root, dark] = css.split('[data-theme="dark"] {');
    expect(root).toContain("--color-bg-canvas: #F7F4EE;");
    expect(dark).toContain("--color-bg-canvas: #121417;");
    expect(root).toContain("--color-border-hairline: color-mix(in srgb, #1C1915 8%, transparent);");
    expect(dark).toContain("--color-accent-tint: color-mix(in srgb, #5AA9E6 10%, transparent);");
    expect(css).toContain("--color-fd-background: var(--color-bg-canvas);");
    expect(css).toContain("@theme inline {");
    expect(css).toContain("--spacing: 4px;");
    expect(css).toContain("--ease-workbench: cubic-bezier(0.22, 1, 0.36, 1);");
  });

  it("records real contrast ratios and the source hash in tokens-meta.json", () => {
    const meta = JSON.parse(buildTokenArtifacts(realTokens)["tokens-meta.json"]);
    expect(meta.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(meta.summary).toMatchObject({ pairs: 62, failures: 0 });
    expect(meta.summary.minimumRatio).toBeGreaterThanOrEqual(4.5);
    expect(meta.contrast.every((row) => row.pass)).toBe(true);
  });

  it("is byte-deterministic", () => {
    expect(buildTokenArtifacts(realTokens)).toEqual(buildTokenArtifacts(realTokens));
  });

  it("--check passes after a build and fails on drift or a missing file", () => {
    const root = makeTree({ [TOKENS_REL]: realTokens });
    expect(runScript(SCRIPT, ["--check", root]).code).toBe(1);
    expect(runScript(SCRIPT, [root]).code).toBe(0);
    expect(runScript(SCRIPT, ["--check", root])).toMatchObject({ code: 0 });

    writeFileSync(dist(root, "tokens.css"), "/* hand edit */\n", { flag: "a" });
    const drift = runScript(SCRIPT, ["--check", root]);
    expect(drift.code).toBe(1);
    expect(drift.out).toContain("stale or missing: packages/design-tokens/dist/tokens.css");

    rmSync(dist(root, "tokens-meta.json"));
    expect(runScript(SCRIPT, ["--check", root]).out).toContain("dist/tokens-meta.json");
  });

  it("fails the build and writes nothing when a pair drops below WCAG AA", () => {
    const tokens = JSON.parse(realTokens);
    tokens.color.dark.textMuted = "#5F6670";
    const root = makeTree({ [TOKENS_REL]: JSON.stringify(tokens) });
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).not.toBe(0);
    expect(out).toMatch(/dark: textMuted on bgRaised = \d\.\d+:1 \(< 4\.5:1\)/);
    expect(existsSync(dist(root, "tokens.css"))).toBe(false);
  });

  it("rejects an unknown colorMix base and a grid unit other than 4 px", () => {
    const tokens = JSON.parse(realTokens);
    tokens.colorMix.borderSubtle.base = "textPrimay";
    expect(() => buildTokenArtifacts(JSON.stringify(tokens))).toThrow(
      'colorMix.borderSubtle needs a color.light base and a light percent, got "textPrimay"',
    );
    const grid = JSON.parse(realTokens);
    grid.meta.gridUnitPx = 8;
    expect(() => buildTokenArtifacts(JSON.stringify(grid))).toThrow(
      "meta.gridUnitPx must be 4 (DESIGN_SYSTEM.md §2.3), got 8",
    );
  });
});
