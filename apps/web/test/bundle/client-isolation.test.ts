// Runs right after `next build` (package.json build script, CP_BUNDLE=1) on the real .next output.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const NEXT = join(import.meta.dirname, "../../.next");
const STATIC = join(NEXT, "static");

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
const text = (path: string) => readFileSync(path, "utf8");
const clientCode = () => files(STATIC).filter((f) => /\.(?:js|css|json)$/.test(f));

describe("production client bundle (DR-W4-001)", () => {
  it("exists: this suite runs after next build", () => {
    expect(existsSync(STATIC)).toBe(true);
    expect(clientCode().length).toBeGreaterThan(10);
  });

  it("ships no Gemini SDK, key name, server tutor or session secret", () => {
    const banned = [
      "@google/genai",
      "GEMINI_API_KEY",
      "generativelanguage.googleapis.com",
      "createTutorServer",
      "@cp/ai-tutor/server",
      "SESSION_SECRET",
      "cp.learnerSessionKey",
    ];
    for (const file of clientCode()) {
      const code = text(file);
      for (const needle of banned) expect(code.includes(needle), `${needle} in ${file}`).toBe(false);
    }
  });

  it("bundles @cp/code-runner/worker as its own worker entry", () => {
    const chunks = join(STATIC, "chunks");
    const bootstrap = readdirSync(chunks).filter((f) => /^turbopack-worker-.*\.js$/.test(f));
    expect(bootstrap.length).toBeGreaterThan(0);
    const entry = clientCode().filter((f) => /self\.onmessage=.*self\.postMessage/.test(text(f)));
    expect(entry).toHaveLength(1);
  });

  it("server-rendered JaoKob sprites use the same /_next/static/media URLs the client renders", () => {
    const client = clientCode().map(text).join("\n");
    // The lesson dock and the home hero (<JaoKobPortrait /> beside the Stage 0 bench).
    for (const page of ["learn/c-cpp/iot/stage-00-silicon-and-binary.html", "index.html"]) {
      const html = text(join(NEXT, "server/app", page));
      const urls = [...new Set(html.match(/\/_next\/static\/media\/(?:adult|childhood)-[\w-]+\.[\w-]+\.webp/g))];
      expect(urls.length, `no JaoKob sprite in ${page}`).toBeGreaterThan(0);
      for (const url of urls) {
        expect(client.includes(url), `${url} missing from client chunks`).toBe(true);
        expect(existsSync(join(STATIC, "media", url.split("/").at(-1) ?? ""))).toBe(true);
      }
    }
  });
});
