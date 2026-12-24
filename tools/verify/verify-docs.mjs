// pnpm verify:docs — enforces the 5 rules of docs/standards/2026-12-04-document-timestamp-and-naming-rules.md §5.
// Usage: node tools/verify/verify-docs.mjs [root]
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import {
  CHANGELOG_RECORD_RE,
  isCalendarDate,
  isTimestamp07,
  listMarkdown,
  privateDocPrefix,
  REPO_ROOT,
  readFrontmatter,
} from "../lib/docs.mjs";

const TIMESTAMP_FIELDS = ["timestamp", "created_at", "updated_at"];
const DATED_DIRS = ["sprints", "adr", "curriculum", "traceability", "standards", "rfc", "archive"];
/** Next.js 16 writes this file on every `next dev`; it is gitignored and not one of our documents. */
const GENERATED_DOC = "apps/web/AGENTS.md";
const LATEX_RE =
  /\\(?:frac|dfrac|tfrac|sqrt|times|div|pm|cdot|leq?|geq?|neq?|approx|equiv|infty|sum|prod|int|lim|rightarrow|leftarrow|Rightarrow|Leftarrow|leftrightarrow|Leftrightarrow|to|implies|iff|alpha|beta|gamma|delta|epsilon|theta|lambda|mu|pi|sigma|omega|Omega|Delta|text|textbf|textit|mathrm|mathbf|mathbb|operatorname|begin|end|left|right|quad|ldots|cdots|circ)(?![A-Za-z])/;
const LINK_RE = /!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?[^)]*\)/g;
const REF_DEF_RE = /^\s{0,3}\[(?!\^)[^\]]+\]:\s*<?([^\s>]+)>?/;
const FENCE_RE = /^\s{0,3}(?:```|~~~)/;

/** Returns "path[:line]: message" strings; empty means every rule passed. */
export function verifyDocs(root) {
  const errors = [];
  const files = listMarkdown(root).filter((rel) => rel !== GENERATED_DOC);
  for (const rel of files) {
    const fail = (message, line) => errors.push(`${rel}${line ? `:${line}` : ""}: ${message}`);
    const text = readFileSync(join(root, rel), "utf8");

    // Rule 1: 3-timestamp frontmatter.
    let frontmatter = null;
    try {
      frontmatter = readFrontmatter(text);
    } catch (error) {
      fail(`invalid YAML frontmatter (${error.message.split("\n")[0]})`);
    }
    for (const field of TIMESTAMP_FIELDS) {
      if (!isTimestamp07(frontmatter?.[field])) {
        fail(`frontmatter "${field}" must be YYYY-MM-DDTHH:mm:ss+07:00`);
      }
    }
    // Same +07:00 offset everywhere, so string order is time order.
    if (frontmatter?.updated_at < frontmatter?.created_at) {
      fail("frontmatter updated_at must not be earlier than created_at");
    }

    // Rule 2: monthly changelog layout.
    if (rel.startsWith("docs/changelog/") && rel !== "docs/changelog/README.md") {
      const match = CHANGELOG_RECORD_RE.exec(rel);
      if (!match || match[1] !== match[3] || !isCalendarDate(match[2])) {
        fail("changelog records must be docs/changelog/YYYY-MM/YYYY-MM-DD-HHmm-<slug>.md");
      }
    }

    // Rule 3: dated governance filenames.
    const [top, folder] = rel.split("/");
    const name = rel.slice(rel.lastIndexOf("/") + 1);
    if (
      top === "docs" &&
      DATED_DIRS.includes(folder) &&
      name !== "README.md" &&
      !(/^\d{4}-\d{2}-\d{2}-/.test(name) && isCalendarDate(name.slice(0, 10)))
    ) {
      fail(`files in docs/${folder}/ must start with a real YYYY-MM-DD- date`);
    }

    // Rules 4 and 5: per-line hygiene and links.
    let inFence = false;
    text.split("\n").forEach((line, index) => {
      const lineNo = index + 1;
      if (line.includes("$")) fail("U+0024 dollar sign is banned, write USD", lineNo);
      if (LATEX_RE.test(line)) fail("LaTeX command is banned, use the Unicode symbol", lineNo);
      if (FENCE_RE.test(line)) {
        inFence = !inFence;
        return;
      }
      if (inFence) return;
      const targets = [...line.replace(/`[^`]*`/g, "").matchAll(LINK_RE)].map((m) => m[1]);
      const refDef = REF_DEF_RE.exec(line);
      if (refDef) targets.push(refDef[1]);
      for (const target of targets) {
        const problem = checkLink(root, rel, target);
        if (problem) fail(`${problem}: ${target}`, lineNo);
      }
    });
  }
  return { errors, fileCount: files.length };
}

function checkLink(root, rel, target) {
  if (/^file:/i.test(target)) return "absolute file:// link";
  if (target.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(target)) return null;
  if (target.startsWith("/")) return "absolute path link, use a relative path";
  let path = target.replace(/[#?].*$/, "");
  try {
    path = decodeURIComponent(path);
  } catch {
    return "malformed link encoding";
  }
  const absolute = resolve(root, dirname(rel), path);
  const repoPath = relative(root, absolute).split(sep).join("/");
  if (repoPath.startsWith("..")) return "relative link escapes the repository";
  if (existsSync(absolute)) return null;
  // DR-W1-003: a public clone lacks .gitignore'd private docs; where they exist, a miss is still broken.
  const prefix = privateDocPrefix(repoPath);
  return prefix && !existsSync(join(root, prefix)) ? null : "broken relative link";
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const started = performance.now();
  const root = resolve(process.argv[2] ?? REPO_ROOT);
  const { errors, fileCount } = verifyDocs(root);
  const elapsed = Math.round(performance.now() - started);
  if (errors.length > 0) {
    console.error(errors.join("\n"));
    console.error(
      `verify:docs FAILED: ${errors.length} error(s) in ${fileCount} files (${elapsed} ms)`,
    );
    process.exit(1);
  }
  console.log(`verify:docs OK: ${fileCount} Markdown files, 5 rules, 0 errors (${elapsed} ms)`);
}
