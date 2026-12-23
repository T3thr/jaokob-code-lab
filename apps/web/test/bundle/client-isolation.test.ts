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
/** Code only the Tier B clang worker may carry: the WASI host import module and its compiler loader. */
const TIER_B = ["wasi_snapshot_preview1", "cp-yowasp-clang-v1"] as const;

/** Turbopack compiles each new Worker(new URL(...)) into f("…/turbopack-worker-*.js", [its chunks]). */
function workerGroups(): string[][] {
  const groups = new Map<string, string[]>();
  for (const file of clientCode().filter((f) => f.endsWith(".js")))
    for (const [, list] of text(file).matchAll(/\.f\("static\/chunks\/turbopack-worker-[\w-]+\.js",(\[[^\]]*\])\)/g)) {
      const chunks = JSON.parse(list ?? "[]") as string[];
      if (chunks[0]) groups.set(chunks[0], chunks);
    }
  return [...groups.values()];
}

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
    const entry = clientCode().filter(
      (f) => /self\.onmessage=.*self\.postMessage/.test(text(f)) && !text(f).includes(TIER_B[0]),
    );
    expect(entry).toHaveLength(1);
  });

  it("keeps Tier A and the lazy Tier B @yowasp/clang worker apart, and both out of first page loads (DR-W5-002)", () => {
    const groups = workerGroups();
    const code = (chunks: string[]) => chunks.map((c) => text(join(NEXT, c))).join("\n");
    const tierB = groups.filter((g) => code(g).includes(TIER_B[0]));
    const tierA = groups.filter((g) => !code(g).includes(TIER_B[0]) && /self\.onmessage=/.test(code(g)));
    expect(tierA).toHaveLength(1);
    expect(tierB).toHaveLength(1);
    const [a = [], b = []] = [tierA[0], tierB[0]];
    for (const needle of [...TIER_B, "runClang", "@yowasp/clang"])
      expect(code(a).includes(needle), `${needle} in the Tier A worker`).toBe(false);
    expect(a[0]).not.toBe(b[0]);

    // The clang toolchain itself is one more step away: a chunk the Tier B worker imports on its first run.
    const toolchain = files(join(STATIC, "chunks")).filter((f) => text(f).includes("yowasp-llvm"));
    expect(toolchain).toHaveLength(1);
    expect(b.some((c) => toolchain[0]?.endsWith(c))).toBe(false);
    expect(readdirSync(join(STATIC, "media")).filter((f) => /^llvm\.core\..*\.wasm$|^llvm-resources\..*\.tar$/.test(f))).toHaveLength(2);

    const pages = files(join(NEXT, "server/app")).filter((f) => f.endsWith(".html"));
    expect(pages.length).toBeGreaterThan(10);
    for (const page of pages) {
      const initial = [...text(page).matchAll(/src="\/_next\/(static\/chunks\/[^"]+\.js)"/g)].map((m) => m[1] ?? "");
      expect(initial.length, page).toBeGreaterThan(0);
      expect(initial.includes(b[0] ?? ""), `Tier B worker entry loaded by ${page}`).toBe(false);
      for (const chunk of initial)
        for (const needle of [...TIER_B, "yowasp-llvm", "llvm.core"])
          expect(text(join(NEXT, chunk)).includes(needle), `${needle} in ${chunk} on ${page}`).toBe(false);
    }
  });

  it("loads esptool-js in a chunk of its own, never with a page (DR-W6-004)", () => {
    // Strings from inside esptool-js 0.7.1 that no code of ours contains.
    const ESPTOOL = ["Hard resetting via RTS pin", "ESP_FLASH_DEFL_BEGIN"];
    const chunks = files(join(STATIC, "chunks")).filter((f) => f.endsWith(".js"));
    for (const needle of ESPTOOL)
      expect(chunks.filter((f) => text(f).includes(needle)), needle).toHaveLength(1);
    // The panel is in the lesson bundle, so its absence from that bundle would make this test meaningless.
    expect(chunks.some((f) => text(f).includes("requestPort") && !text(f).includes(ESPTOOL[0] ?? ""))).toBe(true);

    for (const page of files(join(NEXT, "server/app")).filter((f) => f.endsWith(".html"))) {
      const initial = [...text(page).matchAll(/\/_next\/(static\/chunks\/[^"\\]+\.js)/g)].map((m) => m[1] ?? "");
      expect(initial.length, page).toBeGreaterThan(0);
      for (const chunk of initial)
        for (const needle of ESPTOOL)
          expect(text(join(NEXT, chunk)).includes(needle), `${needle} in ${chunk} on ${page}`).toBe(false);
    }
    // Workers run learner code and must not reach the board either.
    for (const chunk of workerGroups().flat())
      expect(text(join(NEXT, chunk)).includes(ESPTOOL[1] ?? ""), chunk).toBe(false);
  });

  it("ships a hashed 256 and 512 WebP for each of the 7 portraits", () => {
    const media = readdirSync(join(STATIC, "media"));
    for (const size of [256, 512])
      expect(media.filter((f) => new RegExp(`^(?:adult|childhood)-[a-z-]+-${size}\\.[\\w-]+\\.webp$`).test(f))).toHaveLength(7);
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
      // The responsive renders (FR-P2-HRD-001) are in the server HTML too, so the URL checks above cover them.
      for (const size of ["-256.", "-512."])
        expect(urls.some((url) => url.includes(size)), `no ${size} sprite in ${page}`).toBe(true);
    }
  });
});
