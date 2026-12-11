// Shared Markdown helpers for verify-docs, assemble-changelog and build-docs-index.
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

export const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

// Build and test output, Playwright's error-context.md reports included (.gitignore).
const SKIP_DIR_NAMES = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  ".turbo",
  "test-results",
  "playwright-report",
]);
const SKIP_DIR_PATHS = new Set(["raw/inbox", "raw/processing", "raw/archive"]);

// Monthly changelog record path: docs/changelog/YYYY-MM/YYYY-MM-DD-HHmm-<kebab-slug>.md (groups: folder month, file date)
export const CHANGELOG_RECORD_RE =
  /^docs\/changelog\/(\d{4}-\d{2})\/((\d{4}-\d{2})-\d{2})-(?:[01]\d|2[0-3])[0-5]\d-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;

// .gitignore'd private docs (DR-W1-003): readable in dev, absent from public clones.
export const PRIVATE_DOC_PREFIXES = [
  "AGENTS.md",
  "CLAUDE.md",
  ".agents/",
  "docs/sprints/",
  "docs/changelog/",
  "docs/traceability/",
  "docs/rfc/",
  "docs/archive/",
  "docs/integration/",
  "docs/private/",
];

/** The private prefix a repo-relative POSIX path falls under, if any. */
export function privateDocPrefix(rel) {
  return PRIVATE_DOC_PREFIXES.find((prefix) =>
    prefix.endsWith("/") ? `${rel}/`.startsWith(prefix) : rel === prefix,
  );
}

/** Sorted repo-relative POSIX paths of every .md/.mdx file under `dir` (symlinks are not followed). */
export function listMarkdown(root, dir = "") {
  const out = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (!SKIP_DIR_NAMES.has(entry.name) && !SKIP_DIR_PATHS.has(rel)) {
        out.push(...listMarkdown(root, rel));
      }
    } else if (entry.isFile() && /\.mdx?$/.test(entry.name)) {
      out.push(rel);
    }
  }
  return out.sort();
}

/** Parsed YAML frontmatter object, or null when the file has none. Throws on invalid YAML. */
export function readFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match) return null;
  const data = parse(match[1]);
  return data && typeof data === "object" ? data : {};
}

const TIMESTAMP_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})\+07:00$/;

/** True for a real calendar date written as YYYY-MM-DD. */
export function isCalendarDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** True for a real calendar instant written as YYYY-MM-DDTHH:mm:ss+07:00. */
export function isTimestamp07(value) {
  const match = typeof value === "string" && TIMESTAMP_RE.exec(value);
  if (!match) return false;
  const [hour, minute, second] = match.slice(2).map(Number);
  return isCalendarDate(match[1]) && hour < 24 && minute < 60 && second < 60;
}

/** SHA-256 hex over (path, content) pairs, in the given order. */
export function digestFiles(entries) {
  const hash = createHash("sha256");
  for (const [path, content] of entries) hash.update(`${path}\n${content}\n`);
  return hash.digest("hex");
}

/** Markdown table cell text: never breaks the row. */
export function cell(value) {
  return value === undefined || value === null || value === ""
    ? "-"
    : String(value).replaceAll("|", "/").replaceAll("\n", " ");
}
