// pnpm docs:sync (2/2) — rebuilds docs/INDEX.md from the frontmatter of every public document in docs/ (DR-W1-003).
// Usage: node tools/docs/build-docs-index.mjs [root]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  cell,
  digestFiles,
  isTimestamp07,
  listMarkdown,
  privateDocPrefix,
  REPO_ROOT,
  readFrontmatter,
} from "../lib/docs.mjs";

// Tier per public top-level docs/ folder, mirroring AGENTS.md §1 and docs/README.md §1. "" is docs/README.md.
const TIER_BY_FOLDER = {
  "": 1,
  standards: 1,
  adr: 1,
  architecture: 1,
  curriculum: 2,
  "design-system": 2,
  research: 3,
};
const TIER_TITLES = {
  1: "Tier 1 · กติกาและสถาปัตยกรรมที่มีผล (Supreme SSOT)",
  2: "Tier 2 · สัญญาออกแบบ การเชื่อมต่อ และสคีมา",
  3: "Tier 3 · งานวิจัย",
};
const INDEX_REL = "docs/INDEX.md";

export function buildDocsIndex(root) {
  const docs = listMarkdown(root, "docs")
    .filter((rel) => rel !== INDEX_REL && !privateDocPrefix(rel))
    .map((rel) => {
      const text = readFileSync(join(root, rel), "utf8");
      const parts = rel.split("/");
      const folder = parts.length > 2 ? parts[1] : "";
      const tier = TIER_BY_FOLDER[folder];
      if (!tier) throw new Error(`${rel}: docs/${folder}/ has no tier, add it to TIER_BY_FOLDER`);
      return { rel, text, tier, data: readFrontmatter(text) ?? {} };
    });

  const updated = docs.map((d) => d.data.updated_at).filter(isTimestamp07);
  if (updated.length === 0) throw new Error("no docs with a valid updated_at");
  const latest = updated.sort().at(-1);
  const indexPath = join(root, INDEX_REL);
  const existing = existsSync(indexPath) ? readFrontmatter(readFileSync(indexPath, "utf8")) : null;
  const createdAt = isTimestamp07(existing?.created_at) ? existing.created_at : latest;

  const link = (rel) => `[${rel.slice("docs/".length)}](./${rel.slice("docs/".length)})`;
  const out = [
    "---",
    'title: "ดัชนีเอกสารอัตโนมัติ (docs/INDEX.md)"',
    `timestamp: "${latest}"`,
    `created_at: "${createdAt}"`,
    `updated_at: "${latest}"`,
    'status: "generated"',
    'owner: "main-director"',
    'generator: "tools/docs/build-docs-index.mjs"',
    `source_sha256: "${digestFiles(docs.map((d) => [d.rel, d.text]))}"`,
    "---",
    "",
    "# ดัชนีเอกสารอัตโนมัติ (`docs/INDEX.md`)",
    "",
    `สร้างอัตโนมัติด้วย \`pnpm docs:sync\` จาก Frontmatter ของเอกสารสาธารณะ ${docs.length} ฉบับใน \`docs/\` (ไม่รวมโฟลเดอร์ส่วนตัวใน \`.gitignore\`) ห้ามแก้ด้วยมือ ภาพรวมโฟลเดอร์และกติกาอยู่ที่ [docs/README.md](./README.md)`,
  ];

  for (const tier of [1, 2, 3]) {
    const rows = docs.filter((d) => d.tier === tier);
    if (rows.length === 0) continue;
    out.push("", `## ${TIER_TITLES[tier]}`, "");
    out.push("| เอกสาร | version | status | owner | timestamp | updated_at |");
    out.push("| :--- | :---: | :---: | :--- | :--- | :--- |");
    for (const { rel, data } of rows) {
      const cols = [data.version, data.status, data.owner, data.timestamp, data.updated_at];
      out.push(`| ${link(rel)} | ${cols.map(cell).join(" | ")} |`);
    }
  }
  return `${out.join("\n")}\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(process.argv[2] ?? REPO_ROOT);
  writeFileSync(join(root, INDEX_REL), buildDocsIndex(root));
  console.log(`docs:sync ${INDEX_REL} rebuilt`);
}
