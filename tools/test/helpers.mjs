import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach } from "vitest";
import { REPO_ROOT } from "../lib/docs.mjs";

const created = [];
afterEach(() => {
  for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** Writes { relPath: content } into a fresh temp directory, removed after the current test. */
export function makeTree(files, base = tmpdir()) {
  const root = mkdtempSync(join(base, "cp-fixture-"));
  created.push(root);
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), content);
  }
  return root;
}

/** Runs a repo script through its real CLI entry point. */
export function runScript(script, args = [], cwd = REPO_ROOT) {
  const result = spawnSync(process.execPath, [join(REPO_ROOT, script), ...args], {
    cwd,
    encoding: "utf8",
  });
  return { code: result.status, out: `${result.stdout}${result.stderr}` };
}

/** Frontmatter block with the three mandatory +07:00 timestamps. */
export function fm(extra = "", ts = "2026-12-04T19:21:21+07:00") {
  return `---\ntitle: "fixture"\ntimestamp: "${ts}"\ncreated_at: "${ts}"\nupdated_at: "${ts}"\n${extra}---\n\n`;
}
