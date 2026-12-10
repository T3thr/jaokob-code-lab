import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { rolldown } from "rolldown";
import { describe, expect, it } from "vitest";
import { inlineCppRunner } from "./index.ts";

const SRC = new URL(".", import.meta.url).pathname;
const sources = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
  .map((file) => ({ file, text: readFileSync(SRC + file, "utf8") }));

describe("@cp/code-runner package boundary", () => {
  it("imports only relative modules and types from @cp/curriculum-schema", () => {
    let checked = 0;
    for (const { file, text } of sources) {
      for (const [, typeOnly, specifier] of text.matchAll(
        /^(?:import|export) (type )?[^"]*\bfrom "([^"]+)";/gm,
      )) {
        const allowed =
          specifier?.startsWith(".") ||
          (specifier === "@cp/curriculum-schema" && typeOnly !== undefined);
        expect(allowed, `${file} imports ${specifier}`).toBe(true);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("touches no DOM, network or React global", () => {
    const banned =
      /\b(?:document|window|fetch|XMLHttpRequest|WebSocket|localStorage|React|navigator)\b/;
    for (const { file, text } of sources) {
      const code = text.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
      expect(banned.exec(code)?.[0], file).toBeUndefined();
    }
  });

  it("bundles the worker under 200 KB gzipped with no third-party code", async () => {
    const bundle = await rolldown({
      input: `${SRC}worker/runner.worker.ts`,
      platform: "browser",
      logLevel: "silent",
    });
    const { output } = await bundle.generate({ format: "esm", minify: true });
    await bundle.close();
    const [chunk] = output;
    const gzipped = gzipSync(chunk.code).length;
    console.info(
      `@cp/code-runner worker bundle: ${chunk.code.length} B minified, ${gzipped} B gzipped`,
    );
    expect(gzipped).toBeLessThan(200 * 1024);
    expect(Object.keys(chunk.modules).every((id) => id.startsWith(SRC))).toBe(true);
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
