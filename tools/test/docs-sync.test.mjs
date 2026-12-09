import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { privateDocPrefix } from "../lib/docs.mjs";
import { fm, makeTree, runScript } from "./helpers.mjs";

const ASSEMBLE = "tools/docs/assemble-changelog.mjs";
const INDEX = "tools/docs/build-docs-index.mjs";
const VERIFY = "tools/verify/verify-docs.mjs";

const record = (ts, extra) =>
  `---\nrecord_id: "CR-${ts.slice(0, 10).replaceAll("-", "")}-${ts.slice(11, 16).replace(":", "")}"\ntitle: "Record ${ts}"\ntimestamp: "${ts}"\ncreated_at: "${ts}"\nupdated_at: "${ts}"\n${extra}---\n\n# Record\n`;

// Mirrors the real Wave 0 mix: some records carry phase/category, others only version.
const FIXTURE = {
  "CHANGELOG.md": `${fm("", "2026-12-04T03:40:27+07:00")}# hand-written, will be replaced\n`,
  "AGENTS.md": fm(),
  "docs/README.md": `${fm('version: "0.3.0"\nstatus: "active"\nowner: "main-director"\n')}# Docs\n\n[rules](../AGENTS.md) · [ssot](./sprints/2026-12-04-phase-01-ssot.md)\n`,
  "docs/sprints/2026-12-04-phase-01-ssot.md": fm('version: "1.3.0"\n', "2026-12-09T23:03:59+07:00"),
  "docs/changelog/README.md": fm(),
  "docs/standards/2026-12-04-rules.md": fm('version: "1.0.1"\n', "2026-12-04T23:50:33+07:00"),
  "docs/research/tech.md": fm(),
  "docs/changelog/2026-12/2026-12-04-0340-phase-0.md": record(
    "2026-12-04T03:40:27+07:00",
    'phase: "Phase 0"\ncategory: "added"\nstatus: "completed"\n',
  ),
  "docs/changelog/2026-12/2026-12-07-2210-wave-0.md": record(
    "2026-12-07T22:10:07+07:00",
    'version: "0.3.1-lean-sdlc"\nstatus: "verified"\n',
  ),
  "docs/changelog/2026-12/2026-12-07-2135-wave-0-syllabus.md": record(
    "2026-12-07T21:35:43+07:00",
    'version: "0.3.0-wave0-locked"\nsummary_th: "สรุปสั้น"\n',
  ),
};

const sync = (root) => {
  expect(runScript(ASSEMBLE, [root]).code).toBe(0);
  expect(runScript(INDEX, [root]).code).toBe(0);
  return {
    changelog: readFileSync(join(root, "CHANGELOG.md"), "utf8"),
    index: readFileSync(join(root, "docs/INDEX.md"), "utf8"),
  };
};

describe("docs:sync (assemble-changelog + build-docs-index)", () => {
  it("assembles CHANGELOG.md newest first and keeps the original created_at", () => {
    const { changelog } = sync(makeTree(FIXTURE));
    const order = [...changelog.matchAll(/^## \[(.+?)\] - (\S+)/gm)].map((m) => m[2]);
    expect(order).toEqual([
      "2026-12-07T22:10:07+07:00",
      "2026-12-07T21:35:43+07:00",
      "2026-12-04T03:40:27+07:00",
    ]);
    expect(changelog).toContain('created_at: "2026-12-04T03:40:27+07:00"');
    expect(changelog).toContain('timestamp: "2026-12-07T22:10:07+07:00"');
    expect(changelog).toContain('version: "0.3.1-lean-sdlc"');
    expect(changelog).toContain("## [CR-20261204-0340]");
    expect(changelog).toContain("- **Phase:** Phase 0");
    expect(changelog).toContain("สรุปสั้น");
    expect(changelog).toMatch(/source_sha256: "[0-9a-f]{64}"/);
    expect(changelog).toContain(
      "- **Change Record ฉบับเต็ม:** `docs/changelog/2026-12/2026-12-04-0340-phase-0.md`",
    );
    expect(changelog).not.toMatch(/\]\(\.\/docs\/changelog/);
  });

  it("falls back to the oldest record time when CHANGELOG.md does not exist yet", () => {
    const root = makeTree(FIXTURE);
    rmSync(join(root, "CHANGELOG.md"));
    expect(sync(root).changelog).toContain('created_at: "2026-12-04T03:40:27+07:00"');
  });

  it("builds docs/INDEX.md by tier from public docs only (DR-W1-003)", () => {
    const { index } = sync(makeTree(FIXTURE));
    expect(index).toContain('timestamp: "2026-12-04T23:50:33+07:00"');
    expect(index).toContain(
      "[standards/2026-12-04-rules.md](./standards/2026-12-04-rules.md) | 1.0.1",
    );
    expect(index.indexOf("## Tier 1")).toBeLessThan(index.indexOf("## Tier 3"));
    for (const hidden of ["sprints/", "changelog/", "phase-01-ssot", "wave-0"]) {
      expect(index).not.toContain(hidden);
    }
  });

  it("reproduces the same bytes on a public clone without private docs", () => {
    const dev = sync(makeTree(FIXTURE));
    const publicFiles = Object.fromEntries(
      Object.entries(FIXTURE).filter(([rel]) => !privateDocPrefix(rel)),
    );
    const clone = makeTree({
      ...publicFiles,
      "CHANGELOG.md": dev.changelog,
      "docs/INDEX.md": dev.index,
    });
    const assemble = runScript(ASSEMBLE, [clone]);
    expect(assemble.out).toContain("CHANGELOG.md preserved");
    expect(sync(clone)).toEqual(dev);
    const verify = runScript(VERIFY, [clone]);
    expect(verify.out).toContain("0 errors");
    expect(verify.code).toBe(0);
  });

  it("fails when there are no change records and no CHANGELOG.md to preserve", () => {
    const { code, out } = runScript(ASSEMBLE, [makeTree({ "docs/README.md": fm() })]);
    expect(code).toBe(1);
    expect(out).toContain("no change records and no CHANGELOG.md to preserve");
  });

  it("is deterministic: a second run and a fresh copy produce identical bytes", () => {
    const a = makeTree(FIXTURE);
    const first = sync(a);
    expect(sync(a)).toEqual(first);
    expect(sync(makeTree(FIXTURE))).toEqual(first);
  });

  it("emits output that passes verify-docs (0 U+0024, 0 LaTeX, valid relative links)", () => {
    const root = makeTree(FIXTURE);
    sync(root);
    const { code, out } = runScript(VERIFY, [root]);
    expect(out).toContain("0 errors");
    expect(code).toBe(0);
  });

  it("rejects a change record without a valid timestamp", () => {
    const root = makeTree({
      ...FIXTURE,
      "docs/changelog/2026-12/2026-12-08-1200-broken.md": `---\ntitle: "x"\n---\n`,
    });
    const { code, out } = runScript(ASSEMBLE, [root]);
    expect(code).not.toBe(0);
    expect(out).toContain('2026-12-08-1200-broken.md: missing or invalid "timestamp"');
  });

  it("rejects a docs/ folder that has no tier", () => {
    const { code, out } = runScript(INDEX, [makeTree({ ...FIXTURE, "docs/misc/x.md": fm() })]);
    expect(code).not.toBe(0);
    expect(out).toContain("docs/misc/ has no tier");
  });
});
