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
  SYNCED_FILES,
  syncAssets,
  webpDimensions,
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

/** A VP8L file whose header declares size x size. */
function sizedWebp(size, seed = "") {
  const data = Buffer.alloc(5);
  data[0] = 0x2f;
  data.writeUInt32LE((size - 1) | ((size - 1) << 14), 1);
  return webp(Buffer.concat([data, Buffer.from(seed)]));
}

/** Stands in for cwebp: a square image of the asked size that differs per file. */
const resizeWebp = (src, out, size) => writeFileSync(out, sizedWebp(size, src.split("/").at(-1)));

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
  syncAssets(source, dest, { resizeWebp });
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

  it("W3-02: publishes through a staging dir and leaves only the 24 regular files", () => {
    const { source, dest } = synced();
    syncAssets(source, dest, { resizeWebp });
    expect(readdirSync(dest)).toHaveLength(24);
    expect(readdirSync(dest).sort()).toEqual([...SYNCED_FILES].sort());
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

  describe("256 and 512 derivatives (FR-P2-HRD-001, DR-W8-001)", () => {
    const SMALL = "childhood-neutral-left-256.webp";
    const readLock = (dest) => JSON.parse(readFileSync(join(dest, LOCK_FILE), "utf8"));

    it("nests both sizes inside each portrait record and keeps lock.files at the 9 canonical keys", () => {
      const { dest } = synced();
      const { files } = readLock(dest);
      expect(Object.keys(files)).toEqual(ALLOWLIST.map((e) => e.file));
      for (const [file, record] of Object.entries(files)) {
        if (!file.endsWith(".webp")) {
          expect(record).not.toHaveProperty("derivatives");
          continue;
        }
        for (const size of [256, 512]) {
          const name = file.replace(".webp", `-${size}.webp`);
          const bytes = readFileSync(join(dest, name));
          expect(record.derivatives[size]).toEqual({
            file: name,
            sha256: sha256(bytes),
            byteLength: bytes.length,
            width: size,
            height: size,
          });
        }
      }
      expect(SYNCED_FILES.some((f) => f.includes("miracle-plush"))).toBe(false);
    });

    it("fails on a tampered or missing derivative", () => {
      const { dest } = synced();
      writeFileSync(join(dest, SMALL), sizedWebp(256, "tampered"));
      rmSync(join(dest, "adult-neutral-left-512.webp"));
      expect(checkAssets(dest)).toEqual([
        "adult-neutral-left-512.webp: missing, run --sync",
        `${SMALL}: sha256 differs from lock`,
        `${SMALL}: byteLength differs from lock`,
      ]);
    });

    it("fails on wrong pixels even when the lock hash is rewritten to match", () => {
      const { dest } = synced();
      const bytes = sizedWebp(300);
      writeFileSync(join(dest, SMALL), bytes);
      const lock = readLock(dest);
      Object.assign(lock.files["childhood-neutral-left.webp"].derivatives[256], {
        sha256: sha256(bytes),
        byteLength: bytes.length,
      });
      writeFileSync(join(dest, LOCK_FILE), JSON.stringify(lock));
      expect(checkAssets(dest)).toEqual([`${SMALL}: is 300x300, expected 256x256`]);
    });

    it("fails when the lock drops a derivative or records another size", () => {
      const { dest } = synced();
      const lock = readLock(dest);
      delete lock.files["adult-neutral-left.webp"].derivatives[512];
      lock.files["childhood-neutral-left.webp"].derivatives[256].width = 512;
      writeFileSync(join(dest, LOCK_FILE), JSON.stringify(lock));
      expect(checkAssets(dest)).toEqual([
        "adult-neutral-left.webp: lock derivatives must be exactly 256 and 512",
        "adult-neutral-left-512.webp: lock record is missing or not an object",
        `${SMALL}: lock record must name this file at 256x256`,
      ]);
    });

    it("refuses a linked or dangling derivative on --sync and --check, nothing escapes dest", () => {
      const { source, dest } = synced();
      const outside = join(makeTree({}), "escaped.webp");
      rmSync(join(dest, SMALL));
      symlinkSync(outside, join(dest, SMALL));
      expect(() => syncAssets(source, dest, { resizeWebp })).toThrow(/symlink or non-regular file/);
      expect(checkAssets(dest)).toEqual([`${SMALL}: must be a regular file, not a symlink`]);
      expect(existsSync(outside)).toBe(false);
    });

    it("a failing or wrong-size resizer changes nothing in dest and leaves no staging dir", () => {
      const { source, dest } = synced();
      const before = readFileSync(join(dest, LOCK_FILE));
      const wrong = (_src, out) => writeFileSync(out, sizedWebp(64));
      expect(() => syncAssets(source, dest, { resizeWebp: wrong })).toThrow(
        "adult-neutral-left-256.webp: is 64x64, expected 256x256",
      );
      expect(readFileSync(join(dest, LOCK_FILE))).toEqual(before);
      expect(readdirSync(dest).sort()).toEqual([...SYNCED_FILES].sort());
    });

    it("without cwebp, --check passes on the lock alone and a sync names the missing tool", () => {
      const { source, dest } = synced();
      const git = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
      const bin = makeTree({});
      symlinkSync(git, join(bin, "git"));
      vi.stubEnv("PATH", bin);
      try {
        expect(() => syncAssets(source, dest)).toThrow(/cwebp not found on PATH/);
        expect(checkAssets(dest, null)).toEqual([]);
        expect(checkAssets(ASSETS_DIR, null)).toEqual([]);
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it("reads VP8, VP8L and VP8X sizes, and returns null at every truncation instead of throwing", () => {
      const container = (kind, data) => {
        const bytes = webp(data);
        bytes.write(kind, 12, "latin1");
        return bytes;
      };
      const vp8x = container("VP8X", Buffer.from([0, 0, 0, 0, 0xff, 1, 0, 0xff, 0, 0]));
      const vp8 = container("VP8 ", Buffer.from([0, 0, 0, 0x9d, 1, 0x2a, 0, 2, 0, 1]));
      expect(webpDimensions(vp8x)).toEqual({ width: 512, height: 256 });
      expect(webpDimensions(vp8)).toEqual({ width: 512, height: 256 });
      expect(webpDimensions(sizedWebp(16384))).toEqual({ width: 16384, height: 16384 });
      expect(webpDimensions(container("VP8 ", Buffer.alloc(10)))).toBeNull();
      expect(webpDimensions(container("VP8L", Buffer.alloc(5)))).toBeNull();
      for (const whole of [vp8x, vp8, sizedWebp(256)])
        for (let end = 0; end < whole.length; end++) {
          const cut = Buffer.from(whole.subarray(0, end));
          expect(webpDimensions(cut)).toBeNull();
          // The RIFF size rewritten to match, so only the per-layout bounds check is left.
          if (end >= 8) cut.writeUInt32LE(end - 8, 4);
          expect(webpDimensions(cut)).toBeNull();
        }
    });
  });
});
