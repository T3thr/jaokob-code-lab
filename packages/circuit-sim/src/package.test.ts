import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = new URL("./index.ts", import.meta.url).pathname;

/** Every module reachable from src/index.ts through static and dynamic imports. */
function importGraph(entry: string): Map<string, string> {
  const files = new Map<string, string>();
  const visit = (file: string) => {
    if (files.has(file)) return;
    const text = readFileSync(file, "utf8");
    files.set(file, text);
    for (const [, specifier = ""] of text.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)) {
      if (specifier.startsWith(".")) visit(resolve(dirname(file), specifier));
    }
  };
  visit(entry);
  return files;
}

describe("@cp/circuit-sim headless root (DR-W2-002)", () => {
  const graph = importGraph(ROOT);

  it("reaches only HAL, solver, guards and exporter modules", () => {
    const names = [...graph.keys()].map((f) => f.slice(dirname(ROOT).length + 1)).sort();
    expect(names).toEqual([
      "bench.ts",
      "export/wokwi-exporter.ts",
      "hal/esp32-hal.ts",
      "index.ts",
      "solver/dc-nodal-solver.ts",
      "solver/safety-guards.ts",
    ]);
  });

  it("imports no React, DOM, Wokwi elements, AI SDK or Node built-ins", () => {
    for (const [file, text] of graph) {
      for (const [, specifier = ""] of text.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)) {
        expect(
          specifier.startsWith(".") || specifier === "@cp/curriculum-schema",
          `${file} imports ${specifier}`,
        ).toBe(true);
      }
    }
  });

  it("uses no DOM globals and reads no secrets", () => {
    const banned =
      /\b(?:document|window|customElements|HTMLElement|Blob|createObjectURL|localStorage|fetch|process\.env|GEMINI_API_KEY)\b/;
    for (const [file, text] of graph) {
      const code = text.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
      expect(banned.exec(code)?.[0], file).toBeUndefined();
    }
  });

  it("keeps esptool-js and Web Serial behind the ./serial subpath (DR-W6-004)", () => {
    const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    expect(manifest.dependencies["esptool-js"]).toBe("0.7.1");
    expect(manifest.exports["./serial"]).toBe("./src/serial/index.ts");
    const react = importGraph(new URL("./elements/index.ts", import.meta.url).pathname);
    for (const [file, text] of [...graph, ...react])
      expect(text, file).not.toMatch(/esptool-js|\/serial\/|navigator\.serial/);
  });

  it("never embeds a Wokwi iframe anywhere in the package", () => {
    const ui = readFileSync(new URL("./elements/Esp32Breadboard.tsx", import.meta.url), "utf8");
    expect(ui).not.toMatch(/<iframe|wokwi\.com\/projects|embed/i);
  });

  it("loads in plain Node with no DOM", async () => {
    expect(typeof (globalThis as { document?: unknown }).document).toBe("undefined");
    const sim = await import("./index.ts");
    expect(sim.simulateBench([]).snapshot.evidenceTier).toBe("E3");
  });
});
