import { rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { stringify } from "yaml";
import { benchScenario, renderSchemas } from "../verify/verify-schema.mjs";
import { makeTree, runScript } from "./helpers.mjs";

const SCRIPT = "tools/verify/verify-schema.mjs";
const LANG = "content/languages/c-cpp";
const IOT = `${LANG}/tracks/iot`;
const MODULE = `${IOT}/modules/stage-00-blink`;

const LEDGER = `schema_version: "1.0.0"
updated_at: "2026-12-04T03:40:27+07:00"
allowed_states:
  - queued
  - analyzing
  - verified
  - ingested
  - superseded
items: []
`;
const tier = { objectiveTh: "เป้าหมาย", passCriteriaTh: "เกณฑ์ผ่าน" };
/** Smallest lesson that passes LessonManifestSchema and every cross-file check of the fixture language. */
const LESSON = {
  schemaVersion: "1.0.0",
  id: "iot-stage-00-blink",
  languageId: "c-cpp",
  trackId: "iot",
  moduleId: "stage-00-blink",
  stageNumber: 0,
  titleTh: "ไฟกะพริบ",
  titleEn: "Blink",
  createdAt: "2026-12-10T17:00:00+07:00",
  updatedAt: "2026-12-10T17:00:00+07:00",
  workbenchMode: "code-and-circuit",
  masteryTiers: { tier1: tier, tier2: tier, tier3: tier },
  primmWarmup: {
    predict: { code: "x", questionTh: "ทาย", expectedAnswer: "1", explanationTh: "เพราะ" },
  },
  misconceptions: [
    {
      id: "MC-S0-03",
      wrongBeliefTh: "ไม่ต้องมีตัวต้านทาน",
      detectionSignal: "I > 20 mA",
      socraticCounterQuestionTh: "หยุดก่อน",
      hardwareSafetyOverride: true,
    },
  ],
  crossLanguageLinks: [{ languageId: "python", idiom: "Pin(23)", contrastTh: "ต่างกัน" }],
  layers: {
    history: { eraLabel: "1827", mdxSectionId: "history-demo", sourceRefs: ["Ohm (1827)"] },
    lexicon: ["binary"],
    mentalModel: { visualizerKind: "bits-and-ohms", mdxSectionId: "mental-model-demo" },
    guidedLab: {
      starterCodePath: "starter.ino",
      unlockCardIds: ["CARD-OP-BITSHIFT"],
      fallbackHints: { tier1AnalogicalTh: "ก", tier2PinpointTh: "ข", tier3MinimalSnippetTh: "ค" },
      benchTier: 1,
      diagramPath: "../../circuits/tier1-led-btn.diagram.json",
      requiredPins: [23],
      deterministicChecks: [
        {
          id: "blink-loops-1",
          descriptionTh: "กะพริบหนึ่งรอบ",
          allowedEvidenceTiers: ["E3"],
          expectedSerialLines: [],
          expectedPinStates: { 23: "LOW" },
        },
      ],
    },
    professorDefense: {
      challengePromptTh: "อธิบาย",
      probeQuestions: { whyQuestionTh: "ทำไม", edgeCaseProbeTh: "ถ้า", memoryTraceProbeTh: "วาด" },
      rubricWeights: {
        conceptualAccuracyMax: 4,
        edgeCaseAwarenessMax: 4,
        terminologyClarityMax: 2,
        passingScore: 8,
      },
    },
  },
};
const lessonWith = (patch) => stringify({ ...LESSON, ...patch });
const labWith = (patch) =>
  lessonWith({
    layers: { ...LESSON.layers, guidedLab: { ...LESSON.layers.guidedLab, ...patch } },
  });

const CONTENT = {
  [`${LANG}/language.yaml`]: `schemaVersion: "1.0.0"\nid: c-cpp\nnameEn: C / C++\nnameTh: ภาษา C / C++\nrunnerAdapterId: cpp-tracer\ntrackIds: [iot]\n`,
  [`${IOT}/track.yaml`]: `schemaVersion: "1.0.0"\nid: iot\nlanguageId: c-cpp\ntitleEn: ESP32 IoT\ntitleTh: ไอโอที ESP32\nworkbenchMode: code-and-circuit\nexecutionProfile: arduino-esp32\nmoduleIds: [stage-00-blink]\n`,
  [`${LANG}/lexicon/core-cpp.yaml`]: `schemaVersion: "1.0.0"\nlanguageId: c-cpp\nentries:\n  - id: binary\n    termEn: binary\n    partOfSpeech: noun\n    stageNumber: 0\n    ipa: /ˈbaɪ.nə.ri/\n    thaiPhonetic: ไบ-นะ-รี\n    literalRootTh: bi- สอง\n    csMeaningTh: เลขฐานสอง\n    historyNoteTh: ยุคทรานซิสเตอร์\n`,
  [`${LANG}/cards/CARD-OP-BITSHIFT.yaml`]: `schemaVersion: "1.0.0"\nid: CARD-OP-BITSHIFT\ntitleEn: Bit shift\ntitleTh: เลื่อนบิต\nstageNumber: 2\ntrackIds: [iot]\nevidenceTier: E3\nvisualKind: bit-diagram\nsummaryTh: 1 << i\nreview:\n  questionTh: 1 << 3 คือ?\n  answerTh: "8"\n`,
  [`${IOT}/circuits/tier1-led-btn.diagram.json`]: JSON.stringify({
    version: 1,
    author: "fixture",
    editor: "wokwi",
    parts: [
      { type: "board-esp32-devkit-c-v4", id: "esp" },
      { type: "wokwi-resistor", id: "r1", attrs: { value: "220" } },
      { type: "wokwi-led", id: "led1", attrs: { color: "red" } },
    ],
    connections: [
      ["esp:23", "r1:1", "green", []],
      ["r1:2", "led1:A", "green", []],
      ["esp:GND.1", "led1:C", "black", []],
    ],
    dependencies: {},
  }),
  [`${MODULE}/lesson.yaml`]: stringify(LESSON),
  [`${MODULE}/lesson.mdx`]: "## ประวัติ [#history-demo]\n\n## ภาพจำ [#mental-model-demo]\n",
  [`${MODULE}/starter.ino`]: "void setup() {}\nvoid loop() {}\n",
  [`${MODULE}/solution.ino`]: "void setup() {}\nvoid loop() {}\n",
};

/** Fixture repo with schemas already written by the real CLI (--write still validates, so its exit code varies). */
function repo(files = {}) {
  const root = makeTree({ "raw/INGESTION_LEDGER.yaml": LEDGER, ...CONTENT, ...files });
  expect(runScript(SCRIPT, ["--write", root]).out).toContain("schema");
  return root;
}

describe("verify-schema CLI", () => {
  it("writes 7 Draft 2020-12 schemas, then passes parity, content shape and cross-file integrity", () => {
    const root = repo();
    const { code, out } = runScript(SCRIPT, [root]);
    expect(out).toContain(
      "7 JSON Schemas (Draft 2020-12) in parity, ledger valid, 6 content files valid, cross-file integrity OK (languages 1, tracks 1, lessons 1)",
    );
    expect(code).toBe(0);
  });

  it("fails when a schema file drifts or an orphan schema file exists", () => {
    const root = repo();
    writeFileSync(join(root, "specs/schemas/lesson.schema.json"), "{}\n");
    writeFileSync(join(root, "specs/schemas/old.schema.json"), "{}\n");
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).toBe(1);
    expect(out).toContain("specs/schemas/lesson.schema.json: stale or missing");
    expect(out).toContain("specs/schemas/old.schema.json: no Zod schema exports it");
  });

  it("fails on an invalid or missing ingestion ledger", () => {
    const root = repo({
      "raw/INGESTION_LEDGER.yaml": LEDGER.replace(
        "items: []",
        "items:\n  - id: RAW-1\n    state: done\n",
      ),
    });
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).toBe(1);
    expect(out).toContain("raw/INGESTION_LEDGER.yaml: [ingestion-ledger] items.0.state");

    const empty = makeTree({});
    expect(runScript(SCRIPT, ["--write", empty]).out).toContain(
      "raw/INGESTION_LEDGER.yaml: missing",
    );
  });

  it("routes content files to their schema and reports file, schema and field", () => {
    const root = repo({
      [`${LANG}/lexicon/embedded-iot.yaml`]: CONTENT[`${LANG}/lexicon/core-cpp.yaml`]
        .replace("id: binary", "id: bit")
        .replace("historyNoteTh", "audioAssetHash: ABC\n    historyNoteTh"),
      [`${MODULE}/lesson.yaml`]: "schemaVersion: '1.0.0'\n",
      [`${LANG}/cards/broken.yaml`]: "id: [unclosed\n",
      [`${IOT}/circuits/diagram.json`]: JSON.stringify({
        version: 1,
        author: "",
        editor: "wokwi",
        parts: [{ type: "wokwi-led", id: "led1" }],
        connections: [["esp:23", "led1:A", "green"]],
      }),
    });
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).toBe(1);
    expect(out).toContain(`${LANG}/lexicon/embedded-iot.yaml: [lexicon] entries.0.audioAssetHash`);
    expect(out).toContain(`${MODULE}/lesson.yaml: [lesson]`);
    expect(out).toContain(`${LANG}/cards/broken.yaml: cannot parse`);
    expect(out).toContain(
      `${IOT}/circuits/diagram.json: [circuit] connections.0.0: endpoint "esp:23" references undeclared part "esp"`,
    );
    // A lesson that fails its shape check is not cross-checked, so no cascade of follow-up errors.
    expect(out).not.toContain("lesson.mdx");
  });

  it("validates _template shape but skips its cross-file checks", () => {
    const template = "content/languages/_template";
    const valid = repo({
      [`${template}/language.yaml`]: `schemaVersion: "1.0.0"\nid: template-lang\nnameEn: Template\nnameTh: แม่แบบ\nrunnerAdapterId: template-runner\ntrackIds: [template-track]\n`,
    });
    expect(runScript(SCRIPT, [valid]).code).toBe(0);

    const broken = repo({
      [`${template}/tracks/_track-template/track.yaml`]: `schemaVersion: "1.0.0"\nid: Template_Track\nlanguageId: template-lang\ntitleEn: T\ntitleTh: ท\nworkbenchMode: code-and-memory\nexecutionProfile: arduino-esp32\nmoduleIds: [stage-00-template]\n`,
    });
    const { code, out } = runScript(SCRIPT, [broken]);
    expect(code).toBe(1);
    expect(out).toContain(`${template}/tracks/_track-template/track.yaml: [track]`);
    expect(out).not.toContain("has no content/languages/_template");
  });

  it("reports every missing or inconsistent cross-file reference", () => {
    const root = repo({
      [`${LANG}/language.yaml`]: CONTENT[`${LANG}/language.yaml`].replace(
        "trackIds: [iot]",
        "trackIds: [iot, university-c]",
      ),
      [`${LANG}/tracks/robotics/notes.txt`]: "orphan track folder\n",
      [`${IOT}/track.yaml`]: CONTENT[`${IOT}/track.yaml`].replace(
        "moduleIds: [stage-00-blink]",
        "moduleIds: [stage-00-blink, stage-01-missing]",
      ),
      [`${IOT}/modules/stage-09-orphan/lesson.mdx`]: "orphan module folder\n",
      [`${LANG}/lexicon/embedded-iot.yaml`]: CONTENT[`${LANG}/lexicon/core-cpp.yaml`],
      [`${LANG}/cards/WRONG-NAME.yaml`]: CONTENT[`${LANG}/cards/CARD-OP-BITSHIFT.yaml`]
        .replace("id: CARD-OP-BITSHIFT", "id: CARD-ROBOTICS-ONLY")
        .replace("trackIds: [iot]", "trackIds: [robotics]"),
      [`${MODULE}/lesson.yaml`]: lessonWith({
        moduleId: "stage-00-other",
        misconceptions: [{ ...LESSON.misconceptions[0], id: "MC-S2-04" }],
        layers: {
          ...LESSON.layers,
          lexicon: ["binary", "ghost-term"],
          guidedLab: {
            ...LESSON.layers.guidedLab,
            starterCodePath: "missing.ino",
            unlockCardIds: ["CARD-OP-BITSHIFT", "CARD-GHOST", "CARD-ROBOTICS-ONLY"],
            requiredPins: [23, 26],
            deterministicChecks: [
              {
                ...LESSON.layers.guidedLab.deterministicChecks[0],
                id: "blink-without-loop-count",
                expectedPinStates: { 23: "LOW", 33: "HIGH" },
              },
            ],
          },
        },
      }),
      [`${MODULE}/lesson.mdx`]: "## ประวัติ [#history-demo]\n\nไม่มีหัวข้อภาพจำ\n",
    });
    rmSync(join(root, `${MODULE}/solution.ino`));
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).toBe(1);
    const lesson = `${MODULE}/lesson.yaml`;
    for (const message of [
      `${LANG}/language.yaml: trackIds.1: "university-c" has no ${LANG}/tracks/university-c/track.yaml`,
      `${LANG}/tracks/robotics: not listed in language.yaml trackIds`,
      `${IOT}/track.yaml: moduleIds.1: "stage-01-missing" has no ${IOT}/modules/stage-01-missing/lesson.yaml`,
      `${IOT}/modules/stage-09-orphan: not listed in track.yaml moduleIds`,
      `${LANG}/lexicon/embedded-iot.yaml: entries.0.id "binary" is already defined in ${LANG}/lexicon/core-cpp.yaml`,
      `${LANG}/cards/WRONG-NAME.yaml: id "CARD-ROBOTICS-ONLY" must match its file name "WRONG-NAME.yaml"`,
      `${LANG}/cards/WRONG-NAME.yaml: trackIds.0: "robotics" is not a track of c-cpp`,
      `${lesson}: moduleId "stage-00-other" must match its folder "stage-00-blink"`,
      `${lesson}: misconceptions.0.id "MC-S2-04" is not a Stage 0 id`,
      `${lesson}: layers.lexicon.1: "ghost-term" is not defined in ${LANG}/lexicon/*.yaml`,
      `${lesson}: layers.guidedLab.unlockCardIds.1: "CARD-GHOST" has no ${LANG}/cards/CARD-GHOST.yaml`,
      `${lesson}: layers.guidedLab.unlockCardIds.2: card "CARD-ROBOTICS-ONLY" does not list track "iot"`,
      `${lesson}: layers.guidedLab.starterCodePath: "missing.ino" is not a file inside ${LANG}`,
      `${lesson}: missing sibling solution.ino`,
      `${lesson}: layers.guidedLab.requiredPins.1: GPIO 26 is not wired in ${IOT}/circuits/tier1-led-btn.diagram.json`,
      `${lesson}: layers.guidedLab.deterministicChecks.0.id "blink-without-loop-count": missing the required "loops-<n>" token`,
      `${lesson}: layers.guidedLab.deterministicChecks.0.expectedPinStates: GPIO 33 is not in requiredPins`,
      `${lesson}: layers.mentalModel.mdxSectionId: lesson.mdx has no heading ending in [#mental-model-demo]`,
    ]) {
      expect(out).toContain(message);
    }
  });

  it("rejects code paths that escape the language folder, by ../ or through a symlink", () => {
    const traversal = repo({
      [`${MODULE}/lesson.yaml`]: labWith({
        starterCodePath: "../../../../../../outside.ino",
        diagramPath: "../../circuits/absent.diagram.json",
      }),
      "content/outside.ino": "void setup() {}\nvoid loop() {}\n",
    });
    const first = runScript(SCRIPT, [traversal]);
    expect(first.code).toBe(1);
    expect(first.out).toContain(
      `layers.guidedLab.starterCodePath: "../../../../../../outside.ino" is not a file inside ${LANG}`,
    );
    expect(first.out).toContain(
      `layers.guidedLab.diagramPath: "../../circuits/absent.diagram.json" is not a file inside ${LANG}`,
    );

    const linked = repo({ "outside/starter.ino": "void setup() {}\nvoid loop() {}\n" });
    rmSync(join(linked, `${MODULE}/starter.ino`));
    symlinkSync(join(linked, "outside/starter.ino"), join(linked, `${MODULE}/starter.ino`));
    const second = runScript(SCRIPT, [linked]);
    expect(second.code).toBe(1);
    expect(second.out).toContain(
      `layers.guidedLab.starterCodePath: "starter.ino" resolves outside ${LANG} through a symlink`,
    );
  });

  it("rejects sibling solution and lesson.mdx symlinks that escape the language folder", () => {
    const root = repo({
      "outside/solution.ino": "void setup() {}\nvoid loop() {}\n",
      // The escaped lesson.mdx carries both required headings, so only containment can reject it.
      "outside/lesson.mdx": CONTENT[`${MODULE}/lesson.mdx`],
    });
    for (const name of ["solution.ino", "lesson.mdx"]) {
      rmSync(join(root, `${MODULE}/${name}`));
      symlinkSync(join(root, `outside/${name}`), join(root, `${MODULE}/${name}`));
    }
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).toBe(1);
    const lesson = `${MODULE}/lesson.yaml`;
    expect(out).toContain(
      `${lesson}: sibling solution.ino: "solution.ino" resolves outside ${LANG} through a symlink`,
    );
    expect(out).toContain(
      `${lesson}: sibling lesson.mdx: "lesson.mdx" resolves outside ${LANG} through a symlink`,
    );

    // A dangling sibling link is a missing sibling, and a link that stays inside the language passes.
    const dangling = repo();
    rmSync(join(dangling, `${MODULE}/solution.ino`));
    symlinkSync(join(dangling, "outside/gone.ino"), join(dangling, `${MODULE}/solution.ino`));
    expect(runScript(SCRIPT, [dangling]).out).toContain(`${lesson}: missing sibling solution.ino`);

    const inside = repo();
    rmSync(join(inside, `${MODULE}/solution.ino`));
    symlinkSync(join(inside, `${MODULE}/starter.ino`), join(inside, `${MODULE}/solution.ino`));
    expect(runScript(SCRIPT, [inside]).code).toBe(0);
  });

  it("rejects a lexicon file whose languageId is not its enclosing language", () => {
    const root = repo({
      [`${LANG}/lexicon/core-cpp.yaml`]: CONTENT[`${LANG}/lexicon/core-cpp.yaml`].replace(
        "languageId: c-cpp",
        "languageId: python",
      ),
    });
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).toBe(1);
    expect(out).toContain(`${LANG}/lexicon/core-cpp.yaml: languageId "python" must be "c-cpp"`);
  });

  it("resolves named Wokwi pins, so requiredPins 1 and 36 match esp:TX and esp:VP (DR-W6-001)", () => {
    const circuit = `${IOT}/circuits/tier1-led-btn.diagram.json`;
    const diagram = JSON.parse(CONTENT[circuit]);
    diagram.connections.push(["esp:TX", "r1:1", "green", []], ["esp:VP", "r1:2", "green", []]);
    const lesson = (requiredPins) => ({ [`${MODULE}/lesson.yaml`]: labWith({ requiredPins }) });
    const wired = repo({ ...lesson([23, 1, 36]), [circuit]: JSON.stringify(diagram) });
    expect(runScript(SCRIPT, [wired]).code).toBe(0);

    // GPIO 20 has no header pin, and an unwired RX is still reported.
    const { code, out } = runScript(SCRIPT, [repo(lesson([23, 3, 20]))]);
    expect(code).toBe(1);
    expect(out).toContain(`requiredPins.1: GPIO 3 is not wired in ${circuit}`);
    expect(out).toContain(`requiredPins.2: GPIO 20 is not wired in ${circuit}`);
  });

  it("requires the starter and solution to match the lesson's workbench mode", () => {
    const root = repo({ [`${MODULE}/lesson.yaml`]: labWith({ starterCodePath: "starter.c" }) });
    writeFileSync(join(root, `${MODULE}/starter.c`), "int main(void) { return 0; }\n");
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).toBe(1);
    expect(out).toContain(
      "layers.guidedLab.starterCodePath: a code-and-circuit lesson runs .ino files",
    );
  });
});

describe("hybrid tracks and exercises[] (FR-P26-SCH-001)", () => {
  const lesson = `${MODULE}/lesson.yaml`;
  const HYBRID = {
    [`${IOT}/track.yaml`]: CONTENT[`${IOT}/track.yaml`]
      .replace("workbenchMode: code-and-circuit", "workbenchMode: hybrid")
      .replace("executionProfile: arduino-esp32", "executionProfile: hybrid"),
  };
  const CHECK = LESSON.layers.guidedLab.deterministicChecks[0];
  const exercise = (patch = {}) => ({
    id: "blink-twice",
    titleTh: "กะพริบสองครั้ง",
    kind: "drill",
    starterCodePath: "exercises/twice.ino",
    solutionCodePath: "exercises/twice.solution.ino",
    deterministicChecks: [CHECK],
    ...patch,
  });
  const FILES = {
    [`${MODULE}/exercises/twice.ino`]: "void setup() {}\nvoid loop() {}\n",
    [`${MODULE}/exercises/twice.solution.ino`]: "void setup() {}\nvoid loop() {}\n",
  };
  const verify = (files) => runScript(SCRIPT, [repo({ ...FILES, ...files })]);
  const { diagramPath: _d, requiredPins: _p, benchTier: _b, ...lab } = LESSON.layers.guidedLab;
  const { expectedSerialLines: _s, expectedPinStates: _e, ...check } = CHECK;
  /** The same lesson as a standard-c one. */
  const MEMORY = {
    workbenchMode: "code-and-memory",
    layers: {
      ...LESSON.layers,
      guidedLab: {
        ...lab,
        starterCodePath: "starter.c",
        deterministicChecks: [{ ...check, id: "prints-hi", stdin: "", expectedStdout: "hi" }],
      },
    },
  };
  const C_FILES = {
    [`${MODULE}/starter.c`]: "int main(void) { return 0; }\n",
    [`${MODULE}/solution.c`]: "int main(void) { return 0; }\n",
  };

  it("takes a lesson of either mode in a hybrid track, with the file extension of that lesson", () => {
    expect(verify(HYBRID).code).toBe(0);
    expect(verify({ ...HYBRID, ...C_FILES, [lesson]: lessonWith(MEMORY) }).code).toBe(0);
    // Only the .ino solution exists: a memory lesson still needs its own solution.c.
    const missing = verify({
      ...HYBRID,
      [lesson]: lessonWith(MEMORY),
      [`${MODULE}/starter.c`]: C_FILES[`${MODULE}/starter.c`],
    });
    expect(missing.code).toBe(1);
    expect(missing.out).toContain(`${lesson}: missing sibling solution.c`);
  });

  it("still requires the lesson mode of a single-mode track to match", () => {
    const { code, out } = verify({ ...C_FILES, [lesson]: lessonWith(MEMORY) });
    expect(code).toBe(1);
    expect(out).toContain('workbenchMode "code-and-memory" must match track.yaml');
  });

  it("accepts exercises, whose pins default to the lab's", () => {
    const inline = {
      ...exercise({ id: "inline", kind: "example", starterCode: "void setup() {}" }),
      starterCodePath: undefined,
      solutionCodePath: undefined,
    };
    const { code, out } = verify({
      [lesson]: lessonWith({ exercises: [exercise(), JSON.parse(JSON.stringify(inline))] }),
    });
    expect(out).toContain("lessons 1");
    expect(code).toBe(0);
  });

  it("reports duplicate ids, missing files, wrong extensions, bad scenarios and uncovered pins", () => {
    const duplicate = verify({ [lesson]: lessonWith({ exercises: [exercise(), exercise()] }) });
    expect(duplicate.code).toBe(1);
    expect(duplicate.out).toContain(`${lesson}: [lesson] exercises.1.id: duplicate id "blink-twice"`);

    const { code, out } = verify({
      [`${MODULE}/exercises/twice.c`]: "int main(void) { return 0; }\n",
      [lesson]: lessonWith({
        exercises: [
          exercise({
            starterCodePath: "exercises/twice.c",
            solutionCodePath: "exercises/gone.ino",
            deterministicChecks: [{ ...CHECK, id: "no-loop-count" }],
          }),
          exercise({ id: "other-pin", requiredPins: [26] }),
        ],
      }),
    });
    expect(code).toBe(1);
    for (const message of [
      "exercises.0.starterCodePath: a code-and-circuit lesson runs .ino files",
      'exercises.0.solutionCodePath: "exercises/gone.ino" is not a file inside',
      'exercises.0.deterministicChecks.0.id "no-loop-count": missing the required "loops-<n>" token',
      "exercises.1.deterministicChecks.0.expectedPinStates: GPIO 23 is not in requiredPins",
    ]) {
      expect(out).toContain(`${lesson}: ${message}`);
    }
  });

  it("rejects exercise code paths that leave the language folder, by ../ or through a symlink", () => {
    const escaping = "../../../../../../outside.ino";
    const root = repo({
      ...FILES,
      "content/outside.ino": "void setup() {}\nvoid loop() {}\n",
      [lesson]: lessonWith({
        exercises: [exercise({ starterCodePath: escaping, solutionCodePath: "exercises/link.ino" })],
      }),
    });
    symlinkSync(join(root, "content/outside.ino"), join(root, `${MODULE}/exercises/link.ino`));
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).toBe(1);
    expect(out).toContain(`exercises.0.starterCodePath: "${escaping}" is not a file inside ${LANG}`);
    expect(out).toContain(
      `exercises.0.solutionCodePath: "exercises/link.ino" resolves outside ${LANG} through a symlink`,
    );
  });

  it("exports JSON Schemas that let an author omit an exercise's minTier", () => {
    const text = renderSchemas()["lesson.schema.json"];
    for (const branch of JSON.parse(text).oneOf) {
      const { required, properties } = branch.properties.exercises.items;
      expect(properties.minTier.default).toBe(1);
      expect(required).toEqual(["id", "titleTh", "kind"]);
    }
  });
});

describe("benchScenario (reserved tokens in code-and-circuit check ids)", () => {
  it("maps loops, tick, wrap and BTN1 tokens to HardwareInputs", () => {
    expect(benchScenario("boot-report-loops-2")).toEqual({ maxLoopIterations: 2 });
    expect(benchScenario("held-xor-btn1-held-loops-2")).toEqual({
      maxLoopIterations: 2,
      pinLevels: { 4: "LOW" },
    });
    expect(benchScenario("sos-tick-10-loops-150-btn1-tap-1000-1300")).toEqual({
      loopTickMs: 10,
      maxLoopIterations: 150,
      pinEvents: [
        { atMs: 1000, pin: 4, level: "LOW" },
        { atMs: 1300, pin: 4, level: "HIGH" },
      ],
    });
    expect(benchScenario("rollover-wrap-300-tick-10-loops-61")).toEqual({
      startMillis: 2 ** 32 - 300,
      loopTickMs: 10,
      maxLoopIterations: 61,
    });
    // Ordinary words that merely contain a keyword ("taps", "wraps") stay descriptive.
    expect(benchScenario("wraps-and-taps-loops-1")).toEqual({ maxLoopIterations: 1 });
  });

  it.each([
    ["blink-forever", 'missing the required "loops-<n>" token'],
    ["blink-loops-0", '"loops" needs a whole number from 1 to 5000'],
    ["blink-loops-x", '"loops" needs a whole number from 1 to 5000'],
    ["blink-loops-1-loops-2", 'more than one "maxLoopIterations" token'],
    ["tick-0-loops-1", '"tick" needs a whole number from 1 to 1000'],
    ["btn1-pressed-loops-1", '"btn1" must be followed by "held" or "tap"'],
    ["btn1-tap-500-400-loops-1", "btn1-tap must release after it presses"],
    ["btn1-held-btn1-tap-1-2-loops-1", "btn1-held and btn1-tap cannot be combined"],
  ])("rejects %s", (id, message) => {
    expect(() => benchScenario(id)).toThrow(message);
  });
});
