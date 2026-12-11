import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  ALLOWLIST,
  ASSETS_DIR,
  checkAssets,
  LOCK_FILE,
  syncAssets,
} from "../verify/sync-jaokob-assets.mjs";
import { makeTree, runScript } from "./helpers.mjs";

const SCRIPT = "tools/verify/sync-jaokob-assets.mjs";
const COMMIT = "0123456789abcdef0123456789abcdef01234567";
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Smallest container isWebp() accepts: RIFF <size> WEBP VP8L <chunk>. */
function webp(seed) {
  const data = Buffer.from(seed);
  const chunk = Buffer.alloc(8 + data.length);
  chunk.write("VP8L", 0, "latin1");
  chunk.writeUInt32LE(data.length, 4);
  data.copy(chunk, 8);
  const head = Buffer.alloc(12);
  head.write("RIFF", 0, "latin1");
  head.writeUInt32LE(4 + chunk.length, 4);
  head.write("WEBP", 8, "latin1");
  return Buffer.concat([head, chunk]);
}

/** A fake jao-kob checkout: the 9 files, their 3 manifests and a git HEAD ref (no commit is made). */
function fakeUpstream(extra = {}) {
  const files = {};
  const manifests = {};
  for (const entry of ALLOWLIST) {
    const bytes = entry.file.endsWith(".webp") ? webp(entry.file) : Buffer.from(`<${entry.file}>`);
    files[entry.upstream] = bytes;
    const facing = entry.file.match(/-(left|right)\.webp$/)?.[1];
    const record = { outputPath: entry.upstream, sha256: sha256(bytes), byteLength: bytes.length };
    if (facing)
      Object.assign(record, { facing, stage: { mirrorAllowed: false, eyeAnchorFromTop: 0.22 } });
    manifests[entry.manifest] ??= { categories: { characters: [] } };
    manifests[entry.manifest].categories.characters.push(record);
  }
  const plush = webp("plush");
  files["assets/images/characters/jao-kob/versions/v2/adult-miracle-plush-right.webp"] = plush;
  for (const [path, json] of Object.entries(manifests)) files[path] = JSON.stringify(json);
  const root = makeTree({ ...files, ...extra });
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: root });
  writeFileSync(join(root, ".git/refs/heads/main"), `${COMMIT}\n`);
  return root;
}

function synced() {
  const source = fakeUpstream();
  const dest = join(makeTree({}), "assets");
  syncAssets(source, dest);
  return { source, dest };
}

describe("sync-jaokob-assets (FR-MAS-001, DR-W3-001)", () => {
  it("syncs exactly the 9 allowlisted files verbatim and writes the lock", () => {
    const { source, dest } = synced();
    expect(checkAssets(dest, source)).toEqual([]);
    const lock = JSON.parse(readFileSync(join(dest, LOCK_FILE), "utf8"));
    expect(lock).toMatchObject({
      upstreamRepoCommit: COMMIT,
      poReviewStatus: "pending-public-release",
      mirrorAllowed: false,
    });
    expect(Object.keys(lock.files)).toHaveLength(9);
    expect(lock.files["adult-neutral-left.webp"]).toMatchObject({
      facing: "left",
      eyeAnchorFromTop: 0.22,
    });
    for (const entry of ALLOWLIST)
      expect(readFileSync(join(dest, entry.file))).toEqual(
        readFileSync(join(source, entry.upstream)),
      );
    expect(Object.keys(lock.files).some((f) => f.includes("miracle-plush"))).toBe(false);
  });

  it("rejects a spoiler or any non-allowlisted file in the assets folder", () => {
    const { source, dest } = synced();
    writeFileSync(join(dest, "adult-miracle-plush-right.webp"), webp("plush"));
    writeFileSync(join(dest, "paper-fibres.svg"), "<svg/>");
    const errors = checkAssets(dest, source);
    expect(errors).toContain(
      "adult-miracle-plush-right.webp: spoiler asset (adult-miracle-plush-*) is banned",
    );
    expect(errors).toContain("paper-fibres.svg: not in the 9-file non-spoiler allowlist");
    expect(() => syncAssets(source, dest)).toThrow(/spoiler asset/);
  });

  it("fails on a corrupted WebP header even when the lock hash is rewritten to match", () => {
    const { dest } = synced();
    const path = join(dest, "adult-neutral-right.webp");
    const bytes = readFileSync(path);
    bytes.write("WEBQ", 8, "latin1");
    writeFileSync(path, bytes);
    const lockPath = join(dest, LOCK_FILE);
    const lock = JSON.parse(readFileSync(lockPath, "utf8"));
    lock.files["adult-neutral-right.webp"].sha256 = sha256(bytes);
    writeFileSync(lockPath, JSON.stringify(lock));
    expect(checkAssets(dest)).toEqual([
      "adult-neutral-right.webp: not a RIFF/WEBP VP8(L|X) container",
    ]);
  });

  it("fails on hash and size corruption", () => {
    const { dest } = synced();
    writeFileSync(join(dest, "lotus-mark.svg"), "<svg>tampered</svg>");
    expect(checkAssets(dest)).toEqual([
      "lotus-mark.svg: sha256 differs from lock",
      "lotus-mark.svg: byteLength differs from lock",
    ]);
  });

  it("fails when the lock loses its review status or mirror ban", () => {
    const { dest } = synced();
    const lockPath = join(dest, LOCK_FILE);
    const lock = JSON.parse(readFileSync(lockPath, "utf8"));
    writeFileSync(
      lockPath,
      JSON.stringify({ ...lock, poReviewStatus: "approved", mirrorAllowed: true }),
    );
    expect(checkAssets(dest)).toEqual([
      'provenance-lock.json: poReviewStatus must be "pending-public-release"',
      "provenance-lock.json: mirrorAllowed must be false",
    ]);
  });

  it("passes a public-only clone from the lock alone, and flags upstream drift when present", () => {
    const { source, dest } = synced();
    writeFileSync(join(source, ALLOWLIST[0].upstream), webp("redrawn"));
    expect(checkAssets(dest, source).join("\n")).toMatch(
      /bytes differ from .*asset-manifest-v2\.json/,
    );
    rmSync(source, { recursive: true, force: true });
    expect(checkAssets(dest, null)).toEqual([]);
  });

  it("never writes through a symlink into the read-only upstream (CON-001)", () => {
    const { source, dest } = synced();
    const upstreamSvg = join(source, "assets/images/ui/lotus-mark.svg");
    const before = readFileSync(upstreamSvg);
    rmSync(join(dest, "lotus-mark.svg"));
    symlinkSync(upstreamSvg, join(dest, "lotus-mark.svg"));
    expect(() => syncAssets(source, dest)).toThrow(/symlink/);
    expect(() => syncAssets(source, join(source, "mirror/assets"))).toThrow(/inside the upstream/);
    expect(readFileSync(upstreamSvg)).toEqual(before);
    expect(existsSync(join(source, "mirror"))).toBe(false);
  });

  it("W3-02: a dangling lock symlink is refused on --sync and --check, nothing escapes dest", () => {
    const { source, dest } = synced();
    const outside = join(makeTree({}), "escaped.json");
    rmSync(join(dest, LOCK_FILE));
    symlinkSync(outside, join(dest, LOCK_FILE));
    expect(() => syncAssets(source, dest)).toThrow(/symlink or non-regular file/);
    expect(checkAssets(dest, source)).toEqual([
      "provenance-lock.json: must be a regular file, not a symlink",
    ]);
    expect(existsSync(outside)).toBe(false);
  });

  it("W3-02: --check rejects a linked or non-regular asset even when its bytes match", () => {
    const { source, dest } = synced();
    rmSync(join(dest, "lotus-mark.svg"));
    symlinkSync(join(source, "assets/images/ui/lotus-mark.svg"), join(dest, "lotus-mark.svg"));
    rmSync(join(dest, "decision-soft-click.mp3"));
    mkdirSync(join(dest, "decision-soft-click.mp3"));
    expect(checkAssets(dest, source)).toEqual([
      "lotus-mark.svg: must be a regular file, not a symlink",
      "decision-soft-click.mp3: must be a regular file, not a symlink",
    ]);
  });

  it("W3-02: a falsy or non-object lock record fails instead of being skipped", () => {
    const { dest } = synced();
    const lockPath = join(dest, LOCK_FILE);
    const lock = JSON.parse(readFileSync(lockPath, "utf8"));
    lock.files["lotus-mark.svg"] = null;
    lock.files["adult-neutral-left.webp"] = 0;
    lock.files["decision-soft-click.mp3"] = ["sha"];
    writeFileSync(lockPath, JSON.stringify(lock));
    expect(checkAssets(dest)).toEqual([
      "adult-neutral-left.webp: lock record is missing or not an object",
      "lotus-mark.svg: lock record is missing or not an object",
      "decision-soft-click.mp3: lock record is missing or not an object",
    ]);
  });

  it("W3-02: publishes through a staging dir and leaves only the 10 regular files", () => {
    const { source, dest } = synced();
    syncAssets(source, dest);
    expect(readdirSync(dest).sort()).toEqual([...ALLOWLIST.map((e) => e.file), LOCK_FILE].sort());
    expect(checkAssets(dest, source)).toEqual([]);
  });

  it("the committed package assets pass lock-only, and the CLI needs an explicit source to exist", () => {
    expect(checkAssets(ASSETS_DIR, null)).toEqual([]);
    const missing = runScript(SCRIPT, ["--check", "--source", join(makeTree({}), "no-jao-kob")]);
    expect(missing.code).toBe(1);
    expect(missing.out).toContain("jao-kob not found");
    const real = runScript(SCRIPT, ["--check"]);
    expect(real.out).toContain("9 assets, 0 errors");
    expect(real.code).toBe(0);
  });

  it("Batch 1.7: JAOKOB_REPO_DIR pointing nowhere checks the lock only (public clone), --sync still refuses", () => {
    vi.stubEnv("JAOKOB_REPO_DIR", join(makeTree({}), "no-jao-kob"));
    try {
      const lockOnly = runScript(SCRIPT, ["--check"]);
      expect(lockOnly.code).toBe(0);
      expect(lockOnly.out).toContain("has no jao-kob, checking the lock only");
      expect(lockOnly.out).toContain("9 assets, 0 errors (upstream absent, lock-only)");
      const sync = runScript(SCRIPT, ["--sync"]);
      expect(sync.code).toBe(1);
      expect(sync.out).toContain("jao-kob not found");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
