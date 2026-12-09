// pnpm docs:sync (1/2) — rebuilds CHANGELOG.md from docs/changelog/YYYY-MM/*.md, newest first.
// Usage: node tools/docs/assemble-changelog.mjs [root]
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  CHANGELOG_RECORD_RE,
  digestFiles,
  isTimestamp07,
  REPO_ROOT,
  readFrontmatter,
} from "../lib/docs.mjs";

export function listChangelogRecords(root) {
  const base = join(root, "docs/changelog");
  if (!existsSync(base)) return [];
  const records = [];
  for (const month of readdirSync(base, { withFileTypes: true })) {
    if (!month.isDirectory()) continue;
    for (const file of readdirSync(join(base, month.name))) {
      const rel = `docs/changelog/${month.name}/${file}`;
      if (!CHANGELOG_RECORD_RE.test(rel)) continue;
      const text = readFileSync(join(root, rel), "utf8");
      const data = readFrontmatter(text) ?? {};
      if (!isTimestamp07(data.timestamp)) throw new Error(`${rel}: missing or invalid "timestamp"`);
      records.push({ rel, text, data });
    }
  }
  // Same +07:00 offset everywhere, so string order is time order; path breaks ties.
  return records.sort(
    (a, b) => b.data.timestamp.localeCompare(a.data.timestamp) || a.rel.localeCompare(b.rel),
  );
}

export function assembleChangelog(root) {
  const records = listChangelogRecords(root);
  if (records.length === 0) return null;
  const newest = records[0].data;
  const oldest = records.at(-1).data;
  const existingPath = join(root, "CHANGELOG.md");
  const existing = existsSync(existingPath)
    ? readFrontmatter(readFileSync(existingPath, "utf8"))
    : null;
  const createdAt = isTimestamp07(existing?.created_at) ? existing.created_at : oldest.timestamp;

  const header = [
    "---",
    'title: "CHANGELOG"',
    `timestamp: "${newest.timestamp}"`,
    `created_at: "${createdAt}"`,
    `updated_at: "${newest.timestamp}"`,
    ...(newest.version ? [`version: "${newest.version}"`] : []),
    'status: "active"',
    'owner: "main-director"',
    'assembly_source: "docs/changelog/YYYY-MM/"',
    'generator: "tools/docs/assemble-changelog.mjs"',
    `source_sha256: "${digestFiles(records.map((r) => [r.rel, r.text]))}"`,
    "---",
    "",
    "# Changelog",
    "",
    "บันทึกการเปลี่ยนแปลงระดับ Release / Milestone ของคลัง `computer-programming/` ประกอบอัตโนมัติด้วย `pnpm docs:sync` จาก Change Record ใน `docs/changelog/YYYY-MM/` (เรียงใหม่ → เก่าตาม `timestamp`, โซนเวลา `+07:00`) ห้ามแก้ไฟล์นี้ด้วยมือ ให้เพิ่ม Change Record ฉบับใหม่ตาม `docs/changelog/README.md` แทน (บันทึกฉบับเต็มเป็นเอกสารส่วนตัวใน `.gitignore` จึงแสดงเป็นพาธ ไม่ใช่ลิงก์)",
  ];

  const sections = records.map(({ rel, data }) => {
    const name = rel.slice(rel.lastIndexOf("/") + 1);
    const label = data.version ?? data.record_id ?? name.replace(/\.md$/, "");
    const lines = [
      `## [${label}] - ${data.timestamp}${data.title ? ` (${data.title})` : ""}`,
      "",
      ...(data.record_id ? [`- **Record ID:** \`${data.record_id}\``] : []),
      ...(data.phase ? [`- **Phase:** ${data.phase}`] : []),
      ...(data.category ? [`- **Category:** \`${data.category}\``] : []),
      ...(data.status ? [`- **Status:** \`${data.status}\``] : []),
      `- **Change Record ฉบับเต็ม:** \`${rel}\``,
    ];
    if (data.summary_th) lines.push("", String(data.summary_th).trim());
    return lines.join("\n");
  });

  return `${header.join("\n")}\n\n${sections.join("\n\n---\n\n")}\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(process.argv[2] ?? REPO_ROOT);
  const content = assembleChangelog(root);
  if (content === null) {
    // DR-W1-003: a public clone has no private records, so the committed CHANGELOG.md stands.
    if (!existsSync(join(root, "CHANGELOG.md"))) {
      console.error("docs:sync FAILED: no change records and no CHANGELOG.md to preserve");
      process.exit(1);
    }
    console.log("docs:sync CHANGELOG.md preserved (no private change records in this checkout)");
  } else {
    writeFileSync(join(root, "CHANGELOG.md"), content);
    const count = content.match(/^## \[/gm)?.length ?? 0;
    console.log(`docs:sync CHANGELOG.md assembled from ${count} change records`);
  }
}
