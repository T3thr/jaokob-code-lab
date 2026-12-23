// pnpm verify:jaokob: read-only JaoKob asset sync + provenance gate (FR-MAS-001, DR-W3-001, CON-001).
// Usage: node tools/verify/sync-jaokob-assets.mjs --sync|--check [--source <jao-kob dir>]
// --check passes on a public-only clone from provenance-lock.json alone, and cross-checks upstream when present.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  constants,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { REPO_ROOT } from "../lib/docs.mjs";

export const DEFAULT_SOURCE = "/Users/3rapat/MyWork/Project/WebApp/games/jao-kob";
export const ASSETS_DIR = join(REPO_ROOT, "packages/mascot-jaokob/assets");
export const LOCK_FILE = "provenance-lock.json";
export const PO_REVIEW_STATUS = "pending-public-release";

const V2 = "assets/images/characters/jao-kob/versions/v2/";
const MANIFEST_V2 = "assets/images/asset-manifest-v2.json";

/** Square WebP sizes generated next to each portrait (DR-W8-001); the 1024x1024 file stays verbatim. */
export const DERIVATIVE_SIZES = [256, 512];

/** The 9 non-spoiler files (DR-W3-001). adult-miracle-plush-* is an Act 5 spoiler and never listed. */
export const ALLOWLIST = [
  ...[
    "adult-neutral-left",
    "adult-neutral-right",
    "adult-observant-right",
    "adult-determined-right",
    "childhood-neutral-left",
    "childhood-neutral-right",
    "childhood-curious-right",
  ].map((name) => ({ file: `${name}.webp`, upstream: `${V2}${name}.webp`, manifest: MANIFEST_V2 })),
  {
    file: "lotus-mark.svg",
    upstream: "assets/images/ui/lotus-mark.svg",
    manifest: "assets/provenance/sprint-04-visual-slice.json",
  },
  {
    file: "decision-soft-click.mp3",
    upstream: "assets/audio/sfx/decision-soft-click.mp3",
    manifest: "assets/provenance/benchmark-assets.json",
  },
];

const isPortrait = (file) => file.endsWith(".webp");
export const derivativeFile = (file, size) => file.replace(/\.webp$/, `-${size}.webp`);

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** RIFF <size = byteLength - 8> WEBP VP8 /VP8L/VP8X, the same container check as jao-kob's media resolver. */
export function isWebp(bytes) {
  return (
    bytes.length >= 16 &&
    bytes.toString("latin1", 0, 4) === "RIFF" &&
    bytes.readUInt32LE(4) === bytes.length - 8 &&
    bytes.toString("latin1", 8, 12) === "WEBP" &&
    /^VP8[ LX]$/.test(bytes.toString("latin1", 12, 16))
  );
}

/** Canvas size of a RIFF/WEBP file as { width, height }, or null when truncated or not a WebP. */
export function webpDimensions(bytes) {
  if (!isWebp(bytes)) return null;
  const kind = bytes.toString("latin1", 12, 16);
  // Chunk data starts at 20; each layout needs this many bytes in total before its size is readable.
  if (bytes.length < { "VP8 ": 30, VP8L: 25, VP8X: 30 }[kind]) return null;
  if (kind === "VP8X")
    return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  if (kind === "VP8L") {
    if (bytes[20] !== 0x2f) return null;
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  // A lossy key frame: 3-byte frame tag, start code 9d 01 2a, then 14-bit width and height.
  if (bytes.readUIntBE(23, 3) !== 0x9d012a) return null;
  return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
}

/** Why bytes are not a size x size WebP, or null when they are. */
function derivativeError(bytes, size) {
  const actual = webpDimensions(bytes);
  if (!actual) return "not a readable RIFF/WEBP VP8(L|X) image";
  if (actual.width !== size || actual.height !== size)
    return `is ${actual.width}x${actual.height}, expected ${size}x${size}`;
  return null;
}

/** Default resizer: the host's cwebp, needed by --sync only. */
function cwebpResize(srcPath, outPath, size) {
  try {
    execFileSync("cwebp", [
      "-quiet",
      "-q",
      "82",
      "-resize",
      String(size),
      String(size),
      srcPath,
      "-o",
      outPath,
    ]);
  } catch (error) {
    if (error.code === "ENOENT")
      throw new Error("cwebp not found on PATH: --sync needs it (brew install webp)");
    throw error;
  }
}

/** First object in an upstream manifest whose outputPath or path names the file. */
function manifestRecord(source, entry) {
  const stack = [JSON.parse(readFileSync(join(source, entry.manifest), "utf8"))];
  while (stack.length) {
    const node = stack.pop();
    if (node && typeof node === "object") {
      if (!Array.isArray(node) && (node.outputPath ?? node.path) === entry.upstream) return node;
      stack.push(...Object.values(node));
    }
  }
  throw new Error(`${entry.manifest}: no record for ${entry.upstream}`);
}

/** Lock entry for one upstream file, after proving its bytes match the upstream manifest. */
function lockEntry(source, entry) {
  const record = manifestRecord(source, entry);
  const bytes = readFileSync(join(source, entry.upstream));
  const actual = { sha256: sha256(bytes), byteLength: bytes.length };
  if (actual.sha256 !== record.sha256 || actual.byteLength !== record.byteLength)
    throw new Error(`${entry.upstream}: bytes differ from ${entry.manifest} sha256/byteLength`);
  if (!isPortrait(entry.file)) return { upstreamPath: entry.upstream, ...actual };
  if (!isWebp(bytes)) throw new Error(`${entry.upstream}: not a RIFF/WEBP VP8(L|X) container`);
  if (record.stage?.mirrorAllowed !== false)
    throw new Error(`${entry.upstream}: upstream must declare stage.mirrorAllowed false`);
  return {
    upstreamPath: entry.upstream,
    ...actual,
    facing: record.facing,
    eyeAnchorFromTop: record.stage.eyeAnchorFromTop,
  };
}

/** Real path of a possibly missing path: realpath of its nearest existing ancestor plus the rest. */
function realTarget(path) {
  let head = resolve(path);
  let tail = "";
  while (!existsSync(head)) {
    tail = join(basename(head), tail);
    head = dirname(head);
  }
  return join(realpathSync(head), tail);
}

/** lstat that never follows links: null only for ENOENT, so a dangling symlink still counts as present. */
function lstatOrNull(path) {
  try {
    return lstatSync(path);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

/** Everything --sync writes: 9 canonical files, 14 derivatives and the lock. */
export const SYNCED_FILES = [
  ...ALLOWLIST.map((e) => e.file),
  ...ALLOWLIST.filter((e) => isPortrait(e.file)).flatMap((e) =>
    DERIVATIVE_SIZES.map((size) => derivativeFile(e.file, size)),
  ),
  LOCK_FILE,
];
const allowed = new Set(SYNCED_FILES);

/** Files in dest that are not allowlisted; spoilers get a named error. */
function strayFiles(dest) {
  if (!existsSync(dest)) return [];
  return readdirSync(dest)
    .filter((name) => !allowed.has(name) && name !== ".DS_Store")
    .map((name) =>
      /miracle-plush/.test(name)
        ? `${name}: spoiler asset (adult-miracle-plush-*) is banned`
        : `${name}: not in the 9-file non-spoiler allowlist`,
    );
}

/**
 * Copies the allowlist verbatim from a read-only jao-kob checkout, resizes each portrait and writes
 * the lock. options.resizeWebp(srcPath, outPath, size) replaces cwebp in tests.
 */
export function syncAssets(source, dest = ASSETS_DIR, { resizeWebp = cwebpResize } = {}) {
  const stray = strayFiles(dest);
  if (stray.length) throw new Error(stray.join("\n"));
  const upstreamRepoCommit = execFileSync("git", ["-C", source, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  const files = Object.fromEntries(ALLOWLIST.map((e) => [e.file, lockEntry(source, e)]));
  // CON-001: a symlinked target or a dest inside jao-kob would write into the read-only upstream.
  if (`${realTarget(dest)}/`.startsWith(`${realpathSync(source)}/`))
    throw new Error(`${dest}: destination is inside the upstream checkout`);
  for (const name of SYNCED_FILES) {
    const stat = lstatOrNull(join(dest, name));
    if (stat && !stat.isFile())
      throw new Error(`${name}: refusing to write through a symlink or non-regular file`);
  }
  mkdirSync(dest, { recursive: true });
  const lock = {
    upstreamRepo: "jao-kob",
    upstreamRepoCommit,
    poReviewStatus: PO_REVIEW_STATUS,
    mirrorAllowed: false,
    files,
  };
  // Write each file fresh (exclusive create) in a new temp dir inside dest, then rename: a rename
  // replaces a directory entry and never follows a link planted after the check above.
  const staging = mkdtempSync(join(dest, ".sync-"));
  try {
    for (const { file, upstream } of ALLOWLIST) {
      const master = join(staging, file);
      copyFileSync(join(source, upstream), master, constants.COPYFILE_EXCL);
      if (!isPortrait(file)) continue;
      files[file].derivatives = {};
      for (const size of DERIVATIVE_SIZES) {
        const name = derivativeFile(file, size);
        // Resized from the staged copy, so the encoder never opens a path inside jao-kob.
        resizeWebp(master, join(staging, name), size);
        const bytes = readFileSync(join(staging, name));
        const problem = derivativeError(bytes, size);
        if (problem) throw new Error(`${name}: ${problem}`);
        files[file].derivatives[size] = {
          file: name,
          sha256: sha256(bytes),
          byteLength: bytes.length,
          width: size,
          height: size,
        };
      }
    }
    writeFileSync(join(staging, LOCK_FILE), `${JSON.stringify(lock, null, 2)}\n`, { flag: "wx" });
    for (const name of SYNCED_FILES) renameSync(join(staging, name), join(dest, name));
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  return lock;
}

/** Bytes of dest/name when it is a regular file matching its lock record, else null; problems go to errors. */
function lockedBytes(dest, name, locked, errors) {
  if (!locked || typeof locked !== "object" || Array.isArray(locked)) {
    errors.push(`${name}: lock record is missing or not an object`);
    return null;
  }
  const path = join(dest, name);
  const stat = lstatOrNull(path);
  if (!stat?.isFile()) {
    errors.push(
      `${name}: ${stat ? "must be a regular file, not a symlink" : "missing, run --sync"}`,
    );
    return null;
  }
  const bytes = readFileSync(path);
  if (sha256(bytes) !== locked.sha256) errors.push(`${name}: sha256 differs from lock`);
  if (bytes.length !== locked.byteLength) errors.push(`${name}: byteLength differs from lock`);
  return bytes;
}

/** Checks the 256 and 512 files of one portrait in pure Node, so a public clone needs no cwebp. */
function checkDerivatives(dest, file, derivatives, errors) {
  if (Object.keys(derivatives ?? {}).join() !== DERIVATIVE_SIZES.join())
    errors.push(`${file}: lock derivatives must be exactly ${DERIVATIVE_SIZES.join(" and ")}`);
  for (const size of DERIVATIVE_SIZES) {
    const name = derivativeFile(file, size);
    const locked = derivatives?.[size];
    const bytes = lockedBytes(dest, name, locked, errors);
    if (!bytes) continue;
    if (locked.file !== name || locked.width !== size || locked.height !== size)
      errors.push(`${name}: lock record must name this file at ${size}x${size}`);
    const problem = derivativeError(bytes, size);
    if (problem) errors.push(`${name}: ${problem}`);
  }
}

/** Returns error strings; empty means pass. source null skips the upstream cross-check. */
export function checkAssets(dest = ASSETS_DIR, source = null) {
  const lockPath = join(dest, LOCK_FILE);
  const lockStat = lstatOrNull(lockPath);
  if (!lockStat) return [`${LOCK_FILE}: missing, run --sync`];
  if (!lockStat.isFile()) return [`${LOCK_FILE}: must be a regular file, not a symlink`];
  const errors = strayFiles(dest);
  let lock;
  try {
    lock = JSON.parse(readFileSync(lockPath, "utf8"));
  } catch (error) {
    return [`${LOCK_FILE}: invalid JSON (${error.message})`];
  }
  if (lock.poReviewStatus !== PO_REVIEW_STATUS)
    errors.push(`${LOCK_FILE}: poReviewStatus must be "${PO_REVIEW_STATUS}"`);
  if (lock.mirrorAllowed !== false) errors.push(`${LOCK_FILE}: mirrorAllowed must be false`);
  if (!/^[0-9a-f]{40}$/.test(lock.upstreamRepoCommit ?? ""))
    errors.push(`${LOCK_FILE}: upstreamRepoCommit must be a 40-char git SHA`);
  const listed = Object.keys(lock.files ?? {});
  if (listed.join() !== ALLOWLIST.map((e) => e.file).join())
    errors.push(
      `${LOCK_FILE}: files must be exactly the 9 allowlisted assets, got ${listed.length}`,
    );

  for (const entry of ALLOWLIST) {
    const locked = lock.files?.[entry.file];
    const bytes = lockedBytes(dest, entry.file, locked, errors);
    if (isPortrait(entry.file) && locked && typeof locked === "object")
      checkDerivatives(dest, entry.file, locked.derivatives, errors);
    if (!bytes) continue;
    if (isPortrait(entry.file)) {
      if (!isWebp(bytes)) errors.push(`${entry.file}: not a RIFF/WEBP VP8(L|X) container`);
      if (!(locked.eyeAnchorFromTop > 0 && locked.eyeAnchorFromTop < 1))
        errors.push(`${entry.file}: eyeAnchorFromTop must be in (0, 1)`);
      if (!entry.file.endsWith(`-${locked.facing}.webp`))
        errors.push(`${entry.file}: facing "${locked.facing}" does not match the file name`);
    }
    if (source) {
      try {
        const upstream = lockEntry(source, entry);
        for (const key of Object.keys(upstream))
          if (upstream[key] !== locked[key])
            errors.push(`${entry.file}: ${key} differs from upstream jao-kob`);
      } catch (error) {
        errors.push(`upstream: ${error.message}`);
      }
    }
  }
  return errors;
}

function main(argv, env) {
  const mode = argv.find((a) => a === "--sync" || a === "--check");
  const at = argv.indexOf("--source");
  const flag = at >= 0 ? argv[at + 1] : undefined;
  const source = flag ?? env.JAOKOB_REPO_DIR ?? DEFAULT_SOURCE;
  if (!mode || (at >= 0 && !flag)) {
    console.error("usage: sync-jaokob-assets.mjs --sync|--check [--source <jao-kob dir>]");
    return 2;
  }
  const found = existsSync(join(source, MANIFEST_V2));
  // --source demands that upstream; JAOKOB_REPO_DIR only says where it would be, so a public clone
  // (DR-W1-003) can point it nowhere and --check the provenance lock alone. --sync always needs it.
  if (!found && (flag || mode === "--sync")) {
    console.error(`jao-kob not found at ${source} (${MANIFEST_V2} missing)`);
    return 1;
  }
  if (!found && env.JAOKOB_REPO_DIR)
    console.log(`JAOKOB_REPO_DIR=${env.JAOKOB_REPO_DIR} has no jao-kob, checking the lock only`);
  const upstream = found ? source : null;
  try {
    if (mode === "--sync") {
      const lock = syncAssets(source);
      console.log(
        `synced ${Object.keys(lock.files).length} files and ${SYNCED_FILES.length - ALLOWLIST.length - 1} derivatives from jao-kob ${lock.upstreamRepoCommit}`,
      );
    }
    const errors = checkAssets(ASSETS_DIR, upstream);
    for (const error of errors) console.error(`  ${error}`);
    console.log(
      `verify:jaokob: ${ALLOWLIST.length} assets, ${errors.length} errors (${upstream ? "upstream cross-checked" : "upstream absent, lock-only"})`,
    );
    return errors.length ? 1 : 0;
  } catch (error) {
    console.error(error.message);
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  process.exitCode = main(process.argv.slice(2), process.env);
