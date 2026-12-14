import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { rolldown } from "rolldown";
import { describe, expect, it } from "vitest";
import { inlineCppRunner } from "./index.ts";

const SRC = new URL(".", import.meta.url).pathname;
const sources = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
  .map((file) => ({ file, text: readFileSync(SRC + file, "utf8") }));
/** Tier B (DR-W5-002): the lazy @yowasp/clang worker and its WASI host. Everything else is Tier A. */
const isTierB = (file: string) => file.startsWith("wasm/") || file === "worker/clang.worker.ts";
const tierA = sources.filter(({ file }) => !isTierB(file));
const tierB = sources.filter(({ file }) => isTierB(file));
const STATIC_IMPORT = /^(?:import|export) (type )?[^"]*\bfrom "([^"]+)";/gm;
const withoutComments = (text: string) => text.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");

async function bundle(entry: string) {
  const build = await rolldown({ input: SRC + entry, platform: "browser", logLevel: "silent" });
  const { output } = await build.generate({ format: "esm", minify: true });
  await build.close();
  return output;
}

describe("@cp/code-runner package boundary", () => {
  it("Tier A imports only relative modules and types from @cp/curriculum-schema", () => {
    let checked = 0;
    for (const { file, text } of tierA) {
      for (const [, typeOnly, specifier] of text.matchAll(STATIC_IMPORT)) {
        const allowed =
          (specifier?.startsWith(".") && !specifier.includes("wasm/")) ||
          (specifier === "@cp/curriculum-schema" && typeOnly !== undefined);
        expect(allowed, `${file} imports ${specifier}`).toBe(true);
        checked++;
      }
      const code = withoutComments(text);
      expect(code.includes("@yowasp/clang"), `${file} names @yowasp/clang`).toBe(false);
      expect(/\bimport\(/.test(code), `${file} has a dynamic import`).toBe(false);
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("Tier A touches no DOM, network or React global", () => {
    const banned =
      /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|localStorage|React|navigator|caches|WebAssembly)\b/;
    for (const { file, text } of tierA) {
      expect(banned.exec(withoutComments(text))?.[0], file).toBeUndefined();
    }
  });

  it("Tier B reaches only relative modules and a lazy import of @yowasp/clang", () => {
    expect(tierB.map(({ file }) => file).sort()).toEqual([
      "wasm/cache-fetch.ts",
      "wasm/clang-runner.ts",
      "wasm/index.ts",
      "wasm/wasi-runner.ts",
      "worker/clang.worker.ts",
    ]);
    for (const { file, text } of tierB) {
      for (const [, , specifier] of text.matchAll(STATIC_IMPORT))
        expect(specifier?.startsWith("."), `${file} imports ${specifier}`).toBe(true);
      for (const [, specifier] of text.matchAll(/\bimport\("([^"]+)"\)/g))
        expect(specifier, file).toBe("@yowasp/clang");
    }
  });

  it("bundles the Tier A worker under 200 KB gzipped with no third-party or Tier B code", async () => {
    const [chunk] = await bundle("worker/runner.worker.ts");
    const gzipped = gzipSync(chunk.code).length;
    console.info(
      `@cp/code-runner worker bundle: ${chunk.code.length} B minified, ${gzipped} B gzipped`,
    );
    expect(gzipped).toBeLessThan(200 * 1024);
    const modules = Object.keys(chunk.modules);
    expect(modules.every((id) => id.startsWith(SRC) && !id.startsWith(`${SRC}wasm/`))).toBe(true);
    expect(/yowasp|runClang|wasi_snapshot/.test(chunk.code)).toBe(false);
  });

  it("keeps the package entry free of Tier B, so importing @cp/code-runner never loads clang", async () => {
    const output = await bundle("index.ts");
    expect(output).toHaveLength(1);
    const [chunk] = output;
    expect(
      Object.keys(chunk.modules).some((id) => id.includes("/wasm/") || id.includes("node_modules")),
    ).toBe(false);
    expect(/yowasp|wasi_snapshot/.test(chunk.code)).toBe(false);
  });

  it("exposes the same runner inline through the port", async () => {
    const result = await inlineCppRunner.run({
      executionProfile: "standard-c",
      sourceCode: "int main(void) { return 0; }",
    });
    expect(inlineCppRunner.id).toBe("cpp-tracer");
    expect(result.diagnostics).toEqual([]);
  });
});
