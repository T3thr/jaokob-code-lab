// pnpm verify:schema — specs/schemas/*.schema.json parity with Zod, shape validation of raw/INGESTION_LEDGER.yaml and
// every content/ file, then cross-file integrity of every real language under content/languages/ (_template: shape only).
// Usage: node tools/verify/verify-schema.mjs [--write] [root]
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, posix, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { JSON_SCHEMAS } from "@cp/curriculum-schema";
import { parse } from "yaml";
import { REPO_ROOT } from "../lib/docs.mjs";

const SPECS_REL = "specs/schemas";
const LEDGER_REL = "raw/INGESTION_LEDGER.yaml";
const LANGUAGES_REL = "content/languages";
const TEMPLATE_DIR = "_template";
const CONTENT_RULES = [
  [/^content\/languages\/[^/]+\/language\.yaml$/, "language"],
  [/\/track\.yaml$/, "track"],
  [/\/lesson\.yaml$/, "lesson"],
  [/\/lexicon\/[^/]+\.yaml$/, "lexicon"],
  [/\/cards\/[^/]+\.yaml$/, "card"],
  [/\/circuits\/[^/]+\.json$/, "circuit"],
];
/** Code file extension each runner profile executes (starter and its sibling solution). */
const CODE_EXT = { "standard-c": ".c", "arduino-esp32": ".ino" };
const BOARD_PART = "board-esp32-devkit-c-v4";
/** Bench Tier 1 BTN1 (hardware map §3.1): the only button a scenario can press. */
const BTN1_GPIO = 4;
const MILLIS_SPAN = 2 ** 32;

/** { "<name>.schema.json": text } for every exported Zod schema, Draft 2020-12. */
export function renderSchemas() {
  return Object.fromEntries(
    Object.entries(JSON_SCHEMAS).map(([name, schema]) => [
      `${name}.schema.json`,
      `${JSON.stringify(schema.toJSONSchema(), null, 2)}\n`,
    ]),
  );
}

// shortcut: CircuitCheckSchema has no hardwareInputs field (frozen in Wave 3), so the bench scenario lives in reserved
// tokens of the check id; move it into the schema when the Batch 1.7 Studio runner consumes deterministicChecks
/**
 * HardwareInputs for a code-and-circuit check, read from its id (content/languages/_template/README.md §4.1):
 * loops-<n> (required), tick-<ms>, btn1-held, btn1-tap-<press>-<release>, wrap-<ms>. Throws on a malformed id.
 */
export function benchScenario(checkId) {
  const tokens = checkId.split("-");
  const scenario = {};
  const number = (index, what, min, max) => {
    const text = tokens[index] ?? "";
    const value = /^\d+$/.test(text) ? Number(text) : Number.NaN;
    if (!(value >= min && value <= max)) {
      throw new Error(`"${what}" needs a whole number from ${min} to ${max}`);
    }
    return value;
  };
  const set = (key, value) => {
    if (key in scenario) throw new Error(`more than one "${key}" token`);
    scenario[key] = value;
  };
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === "loops") set("maxLoopIterations", number(++i, "loops", 1, 5000));
    else if (token === "tick") set("loopTickMs", number(++i, "tick", 1, 1000));
    else if (token === "wrap")
      set("startMillis", MILLIS_SPAN - number(++i, "wrap", 1, MILLIS_SPAN - 1));
    else if (token === "btn1" && tokens[i + 1] === "held") {
      set("pinLevels", { [BTN1_GPIO]: "LOW" });
      i++;
    } else if (token === "btn1" && tokens[i + 1] === "tap") {
      const press = number(i + 2, "btn1-tap press", 0, 3_600_000);
      const release = number(i + 3, "btn1-tap release", 1, 3_600_000);
      if (release <= press) throw new Error("btn1-tap must release after it presses");
      set("pinEvents", [
        { atMs: press, pin: BTN1_GPIO, level: "LOW" },
        { atMs: release, pin: BTN1_GPIO, level: "HIGH" },
      ]);
      i += 3;
    } else if (token === "btn1") throw new Error('"btn1" must be followed by "held" or "tap"');
  }
  if (!("maxLoopIterations" in scenario)) throw new Error('missing the required "loops-<n>" token');
  if ("pinLevels" in scenario && "pinEvents" in scenario) {
    throw new Error("btn1-held and btn1-tap cannot be combined");
  }
  return scenario;
}

function listFiles(root, dir) {
  if (!existsSync(join(root, dir))) return [];
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return listFiles(root, rel);
    return entry.isFile() ? [rel] : [];
  });
}

const subdirs = (root, dir) =>
  existsSync(join(root, dir))
    ? readdirSync(join(root, dir), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort()
    : [];

const isFile = (root, rel) => existsSync(join(root, rel)) && statSync(join(root, rel)).isFile();

function validateFile(root, rel, name) {
  let data;
  try {
    const text = readFileSync(join(root, rel), "utf8");
    data = rel.endsWith(".json") ? JSON.parse(text) : parse(text);
  } catch (error) {
    return { data, errors: [`${rel}: cannot parse (${error.message.split("\n")[0]})`] };
  }
  const result = JSON_SCHEMAS[name].safeParse(data);
  if (result.success) return { data: result.data, errors: [] };
  return {
    data,
    errors: result.error.issues.map(
      (issue) => `${rel}: [${name}] ${issue.path.join(".") || "(root)"}: ${issue.message}`,
    ),
  };
}

/** Cross-file errors of one lesson that already passed its shape check. */
function checkLesson(root, ctx, lessonRel, lesson) {
  const { langRel, lang, track, moduleId, lexicon, cards, parsed } = ctx;
  const errors = [];
  const fail = (message) => errors.push(`${lessonRel}: ${message}`);
  const lessonDir = posix.dirname(lessonRel);
  const lab = lesson.layers.guidedLab;

  if (lesson.languageId !== lang) fail(`languageId "${lesson.languageId}" must be "${lang}"`);
  if (lesson.trackId !== track.id) fail(`trackId "${lesson.trackId}" must be "${track.id}"`);
  if (lesson.moduleId !== moduleId)
    fail(`moduleId "${lesson.moduleId}" must match its folder "${moduleId}"`);
  if (lesson.workbenchMode !== track.workbenchMode) {
    fail(`workbenchMode "${lesson.workbenchMode}" must match track.yaml "${track.workbenchMode}"`);
  }
  lesson.misconceptions.forEach((misconception, i) => {
    if (misconception.id[4] !== String(lesson.stageNumber)) {
      fail(`misconceptions.${i}.id "${misconception.id}" is not a Stage ${lesson.stageNumber} id`);
    }
  });
  lesson.layers.lexicon.forEach((id, i) => {
    if (!lexicon.has(id))
      fail(`layers.lexicon.${i}: "${id}" is not defined in ${langRel}/lexicon/*.yaml`);
  });
  lab.unlockCardIds.forEach((id, i) => {
    const card = cards.get(id);
    if (!card)
      fail(`layers.guidedLab.unlockCardIds.${i}: "${id}" has no ${langRel}/cards/${id}.yaml`);
    else if (!card.trackIds.includes(lesson.trackId)) {
      fail(
        `layers.guidedLab.unlockCardIds.${i}: card "${id}" does not list track "${lesson.trackId}"`,
      );
    }
  });

  // Paths resolve from the lesson folder and must land on a real file inside this language, symlinks included.
  const langReal = realpathSync(join(root, langRel));
  const fileInLanguage = (field, path, missing) => {
    const rel = posix.normalize(posix.join(lessonDir, path));
    const inside = (target) => target.startsWith(`${langReal}${sep}`);
    if (!rel.startsWith(`${langRel}/`) || !isFile(root, rel)) {
      fail(missing ?? `${field}: "${path}" is not a file inside ${langRel} (resolved ${rel})`);
      return null;
    }
    if (!inside(realpathSync(join(root, rel)))) {
      fail(`${field}: "${path}" resolves outside ${langRel} through a symlink`);
      return null;
    }
    return rel;
  };
  const ext = CODE_EXT[track.executionProfile];
  const starter = fileInLanguage("layers.guidedLab.starterCodePath", lab.starterCodePath);
  if (starter && posix.extname(starter) !== ext) {
    fail(
      `layers.guidedLab.starterCodePath: track profile ${track.executionProfile} runs ${ext} files`,
    );
  }
  fileInLanguage(`sibling solution${ext}`, `solution${ext}`, `missing sibling solution${ext}`);

  if (lab.diagramPath !== undefined) {
    const diagramRel = fileInLanguage("layers.guidedLab.diagramPath", lab.diagramPath);
    const diagram = diagramRel ? parsed.get(diagramRel) : undefined;
    if (diagramRel && !diagram) {
      fail(`layers.guidedLab.diagramPath: ${diagramRel} is not a valid circuits/*.json diagram`);
    }
    if (diagram && lab.requiredPins) {
      const boards = diagram.parts
        .filter((part) => part.type === BOARD_PART)
        .map((part) => part.id);
      // biome-ignore lint/complexity/noFlatMapIdentity: each connection is a [from, to, color, route] 4-tuple, so .flat() would add color and route
      const wired = new Set(diagram.connections.flatMap(([from, to]) => [from, to]));
      // shortcut: numeric Wokwi pin names cover every Bench Tier 1 GPIO; map TX/RX/VP/VN through the circuit-sim pinout if a lesson ever requires GPIO 1, 3, 36 or 39
      lab.requiredPins.forEach((gpio, i) => {
        if (!boards.some((board) => wired.has(`${board}:${gpio}`))) {
          fail(`layers.guidedLab.requiredPins.${i}: GPIO ${gpio} is not wired in ${diagramRel}`);
        }
      });
    }
  }
  if (lesson.workbenchMode === "code-and-circuit") {
    lab.deterministicChecks.forEach((check, i) => {
      const at = `layers.guidedLab.deterministicChecks.${i}`;
      try {
        benchScenario(check.id);
      } catch (error) {
        fail(`${at}.id "${check.id}": ${error.message}`);
      }
      for (const pin of Object.keys(check.expectedPinStates)) {
        if (!lab.requiredPins.includes(Number(pin))) {
          fail(`${at}.expectedPinStates: GPIO ${pin} is not in requiredPins`);
        }
      }
    });
  }

  const mdxRel = fileInLanguage("sibling lesson.mdx", "lesson.mdx", "missing sibling lesson.mdx");
  if (mdxRel) {
    const mdx = readFileSync(join(root, mdxRel), "utf8");
    for (const [field, id] of [
      ["layers.history.mdxSectionId", lesson.layers.history.mdxSectionId],
      ["layers.mentalModel.mdxSectionId", lesson.layers.mentalModel.mdxSectionId],
    ]) {
      if (!new RegExp(`^#{1,6} .*\\[#${id}\\]\\s*$`, "m").test(mdx)) {
        fail(`${field}: lesson.mdx has no heading ending in [#${id}]`);
      }
    }
  }
  return errors;
}

/** Cross-file integrity of every language folder except _template, using the files that passed their shape check. */
function checkLanguages(root, parsed) {
  const errors = [];
  const summary = { languages: 0, tracks: 0, lessons: 0 };
  for (const lang of subdirs(root, LANGUAGES_REL).filter((name) => name !== TEMPLATE_DIR)) {
    const langRel = `${LANGUAGES_REL}/${lang}`;
    const fail = (rel, message) => errors.push(`${rel}: ${message}`);
    const manifestRel = `${langRel}/language.yaml`;
    if (!isFile(root, manifestRel)) {
      fail(langRel, "missing language.yaml");
      continue;
    }
    const language = parsed.get(manifestRel);
    if (!language) continue; // its shape errors are already reported
    summary.languages++;
    if (language.id !== lang)
      fail(manifestRel, `id "${language.id}" must match its folder "${lang}"`);

    const lexicon = new Map();
    const cards = new Map();
    for (const [rel, data] of parsed) {
      if (rel.startsWith(`${langRel}/lexicon/`)) {
        if (data.languageId !== lang)
          fail(rel, `languageId "${data.languageId}" must be "${lang}"`);
        data.entries.forEach((entry, i) => {
          const first = lexicon.get(entry.id);
          if (first) fail(rel, `entries.${i}.id "${entry.id}" is already defined in ${first}`);
          else lexicon.set(entry.id, rel);
        });
      } else if (rel.startsWith(`${langRel}/cards/`)) {
        const name = posix.basename(rel, ".yaml");
        if (data.id !== name) fail(rel, `id "${data.id}" must match its file name "${name}.yaml"`);
        data.trackIds.forEach((trackId, i) => {
          if (!language.trackIds.includes(trackId))
            fail(rel, `trackIds.${i}: "${trackId}" is not a track of ${lang}`);
        });
        cards.set(data.id, data);
      }
    }

    const tracksRel = `${langRel}/tracks`;
    for (const dir of subdirs(root, tracksRel)) {
      if (!language.trackIds.includes(dir))
        fail(`${tracksRel}/${dir}`, "not listed in language.yaml trackIds");
    }
    const lessonIds = new Map();
    language.trackIds.forEach((trackId, t) => {
      const trackRel = `${tracksRel}/${trackId}/track.yaml`;
      if (!isFile(root, trackRel)) {
        fail(manifestRel, `trackIds.${t}: "${trackId}" has no ${trackRel}`);
        return;
      }
      const track = parsed.get(trackRel);
      if (!track) return;
      summary.tracks++;
      if (track.id !== trackId)
        fail(trackRel, `id "${track.id}" must match its folder "${trackId}"`);
      if (track.languageId !== lang)
        fail(trackRel, `languageId "${track.languageId}" must be "${lang}"`);
      const modulesRel = `${tracksRel}/${trackId}/modules`;
      for (const dir of subdirs(root, modulesRel)) {
        if (!track.moduleIds.includes(dir))
          fail(`${modulesRel}/${dir}`, "not listed in track.yaml moduleIds");
      }
      track.moduleIds.forEach((moduleId, m) => {
        const lessonRel = `${modulesRel}/${moduleId}/lesson.yaml`;
        if (!isFile(root, lessonRel)) {
          fail(trackRel, `moduleIds.${m}: "${moduleId}" has no ${lessonRel}`);
          return;
        }
        const lesson = parsed.get(lessonRel);
        if (!lesson) return;
        summary.lessons++;
        const ctx = { langRel, lang, track, moduleId, lexicon, cards, parsed };
        errors.push(...checkLesson(root, ctx, lessonRel, lesson));
        const first = lessonIds.get(lesson.id);
        if (first) fail(lessonRel, `id "${lesson.id}" is already used by ${first}`);
        else lessonIds.set(lesson.id, lessonRel);
      });
    });
  }
  return { errors, summary };
}

/** Errors for stale/missing/extra schema files, invalid ledger or content files, and broken cross-file references. */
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
    errors.push(...validateFile(root, LEDGER_REL, "ingestion-ledger").errors);
  } else {
    errors.push(`${LEDGER_REL}: missing`);
  }
  const parsed = new Map();
  for (const rel of listFiles(root, "content").sort()) {
    const rule = CONTENT_RULES.find(([pattern]) => pattern.test(rel));
    if (!rule) continue;
    checked.push(rel);
    const result = validateFile(root, rel, rule[1]);
    errors.push(...result.errors);
    if (result.errors.length === 0) parsed.set(rel, result.data);
  }
  const integrity = checkLanguages(root, parsed);
  errors.push(...integrity.errors);
  return {
    errors,
    schemaCount: Object.keys(rendered).length,
    checked,
    integrity: integrity.summary,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const write = args.includes("--write");
  const root = resolve(args.find((arg) => !arg.startsWith("--")) ?? REPO_ROOT);
  const { errors, schemaCount, checked, integrity } = verifySchemas(root, { write });
  if (errors.length > 0) {
    console.error(errors.join("\n"));
    console.error(`verify:schema FAILED: ${errors.length} error(s)`);
    process.exit(1);
  }
  const contentCount = checked.filter((rel) => rel.startsWith("content/")).length;
  const { languages, tracks, lessons } = integrity;
  console.log(
    `verify:schema OK: ${schemaCount} JSON Schemas (Draft 2020-12) ${write ? "written" : "in parity"}, ledger valid, ${contentCount} content files valid, cross-file integrity OK (languages ${languages}, tracks ${tracks}, lessons ${lessons})`,
  );
}
