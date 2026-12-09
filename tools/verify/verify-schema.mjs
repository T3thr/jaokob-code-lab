// pnpm verify:schema — specs/schemas/*.schema.json parity with Zod, plus validation of raw/INGESTION_LEDGER.yaml and content/.
// Usage: node tools/verify/verify-schema.mjs [--write] [root]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { JSON_SCHEMAS } from "@cp/curriculum-schema";
import { parse } from "yaml";
import { REPO_ROOT } from "../lib/docs.mjs";

const SPECS_REL = "specs/schemas";
const LEDGER_REL = "raw/INGESTION_LEDGER.yaml";
// shortcut: shape-only validation, cross-file checks (lexicon/card ids, diagramPath on disk) belong in Batch 1.6 with real content
const CONTENT_RULES = [
  [/^content\/languages\/[^/]+\/language\.yaml$/, "language"],
  [/\/track\.yaml$/, "track"],
  [/\/lesson\.yaml$/, "lesson"],
  [/\/lexicon\/[^/]+\.yaml$/, "lexicon"],
  [/\/cards\/[^/]+\.yaml$/, "card"],
  [/\/circuits\/[^/]+\.json$/, "circuit"],
];

/** { "<name>.schema.json": text } for every exported Zod schema, Draft 2020-12. */
export function renderSchemas() {
  return Object.fromEntries(
    Object.entries(JSON_SCHEMAS).map(([name, schema]) => [
      `${name}.schema.json`,
      `${JSON.stringify(schema.toJSONSchema(), null, 2)}\n`,
    ]),
  );
}

function listFiles(root, dir) {
  if (!existsSync(join(root, dir))) return [];
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return listFiles(root, rel);
    return entry.isFile() ? [rel] : [];
  });
}

function validateFile(root, rel, name) {
  let data;
  try {
    const text = readFileSync(join(root, rel), "utf8");
    data = rel.endsWith(".json") ? JSON.parse(text) : parse(text);
  } catch (error) {
    return [`${rel}: cannot parse (${error.message.split("\n")[0]})`];
  }
  const result = JSON_SCHEMAS[name].safeParse(data);
  if (result.success) return [];
  return result.error.issues.map(
    (issue) => `${rel}: [${name}] ${issue.path.join(".") || "(root)"}: ${issue.message}`,
  );
}

/** Errors for stale/missing/extra schema files and invalid ledger or content files. */
export function verifySchemas(root, { write = false } = {}) {
  const errors = [];
  const rendered = renderSchemas();
  const specsDir = join(root, SPECS_REL);
  if (write) {
    mkdirSync(specsDir, { recursive: true });
    for (const [file, text] of Object.entries(rendered)) writeFileSync(join(specsDir, file), text);
  }
  for (const [file, text] of Object.entries(rendered)) {
    const path = join(specsDir, file);
    if (!existsSync(path) || readFileSync(path, "utf8") !== text) {
      errors.push(`${SPECS_REL}/${file}: stale or missing, run pnpm verify:schema --write`);
    }
  }
  const onDisk = existsSync(specsDir) ? readdirSync(specsDir) : [];
  for (const file of onDisk.filter((f) => f.endsWith(".schema.json") && !(f in rendered))) {
    errors.push(`${SPECS_REL}/${file}: no Zod schema exports it, delete it`);
  }

  const checked = [];
  if (existsSync(join(root, LEDGER_REL))) {
    checked.push(LEDGER_REL);
    errors.push(...validateFile(root, LEDGER_REL, "ingestion-ledger"));
  } else {
    errors.push(`${LEDGER_REL}: missing`);
  }
  for (const rel of listFiles(root, "content").sort()) {
    const rule = CONTENT_RULES.find(([pattern]) => pattern.test(rel));
    if (!rule) continue;
    checked.push(rel);
    errors.push(...validateFile(root, rel, rule[1]));
  }
  return { errors, schemaCount: Object.keys(rendered).length, checked };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const write = args.includes("--write");
  const root = resolve(args.find((arg) => !arg.startsWith("--")) ?? REPO_ROOT);
  const { errors, schemaCount, checked } = verifySchemas(root, { write });
  if (errors.length > 0) {
    console.error(errors.join("\n"));
    console.error(`verify:schema FAILED: ${errors.length} error(s)`);
    process.exit(1);
  }
  const contentCount = checked.filter((rel) => rel.startsWith("content/")).length;
  console.log(
    `verify:schema OK: ${schemaCount} JSON Schemas (Draft 2020-12) ${write ? "written" : "in parity"}, ledger valid, ${contentCount} content files valid`,
  );
}
