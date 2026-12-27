import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  CardSchema,
  CircuitDiagramSchema,
  EvidenceTierSchema,
  ExecutionProfileSchema,
  IngestionLedgerSchema,
  JSON_SCHEMAS,
  LanguageManifestSchema,
  LessonManifestSchema,
  LexiconFileSchema,
  TrackManifestSchema,
  wokwiPinForGpio,
} from "./index.ts";

type Obj = Record<string, unknown>;
// biome-ignore lint/suspicious/noExplicitAny: fixtures are deliberately mutated into shapes the schemas must reject
type Draft = any;
/** Deep-cloned fixture with one change applied through `edit`. */
const variant = (base: Obj, edit: (copy: Draft) => void): Obj => {
  const copy = structuredClone(base);
  edit(copy);
  return copy;
};
const ok = (schema: z.ZodType, value: unknown) =>
  expect(schema.safeParse(value).error).toBeUndefined();
const bad = (schema: z.ZodType, value: unknown) =>
  expect(schema.safeParse(value).success).toBe(false);

const TS = "2026-12-09T22:44:45+07:00";
const hints = {
  tier1AnalogicalTh: "เปรียบ",
  tier2PinpointTh: "ชี้จุด",
  tier3MinimalSnippetTh: "โครงย่อ",
};
const tier = { objectiveTh: "เป้าหมาย", passCriteriaTh: "เกณฑ์ผ่าน" };

const memoryLesson: Obj = {
  schemaVersion: "1.0.0",
  id: "stage-00-binary-ascii-stdio",
  languageId: "c-cpp",
  trackId: "university-c",
  moduleId: "stage-00-binary-ascii-stdio",
  stageNumber: 0,
  titleTh: "เลขฐานสอง ASCII และ stdio",
  titleEn: "Binary, ASCII and stdio",
  createdAt: TS,
  updatedAt: TS,
  workbenchMode: "code-and-memory",
  masteryTiers: { tier1: tier, tier2: tier, tier3: tier },
  primmWarmup: {
    predict: {
      code: 'printf("%d + %d = %d\\n", 5, 2, 5 + 2);',
      questionTh: "ทายผลลัพธ์",
      expectedAnswer: "5 + 2 = 7",
      explanationTh: "\\n ขึ้นบรรทัดใหม่",
    },
    parsons: {
      promptTh: "เรียงโครงโปรแกรม",
      solutionLines: [
        "#include <stdio.h>",
        "int main(void) {",
        'printf("hi\\n");',
        "return 0;",
        "}",
      ],
    },
  },
  misconceptions: [
    {
      id: "MC-S0-01",
      wrongBeliefTh: "ลืม \\n แล้วขึ้นบรรทัดเอง",
      detectionSignal: "fail test line split",
      socraticCounterQuestionTh: "ตัวอักษรใดเลื่อนบรรทัด?",
    },
  ],
  crossLanguageLinks: [
    { languageId: "python", idiom: "print() / input()", contrastTh: "print ขึ้นบรรทัดเอง" },
  ],
  layers: {
    history: { eraLabel: "1972", mdxSectionId: "c-origins", sourceRefs: ["K&R 2nd Ed."] },
    lexicon: ["binary", "ascii", "stdout"],
    mentalModel: { visualizerKind: "bits-and-ascii", mdxSectionId: "bit-to-ascii" },
    guidedLab: {
      starterCodePath: "starter.c",
      unlockCardIds: ["CARD-C-STDIO-PRINTF"],
      fallbackHints: hints,
      deterministicChecks: [
        {
          id: "prints-summary",
          descriptionTh: "พิมพ์ใบสรุปผล",
          allowedEvidenceTiers: ["E3"],
          stdin: "Somchai 66001 87\n",
          expectedStdout: "Name: Somchai\nScore: 87\n",
        },
      ],
    },
    professorDefense: {
      challengePromptTh: "อธิบาย stdout",
      probeQuestions: {
        whyQuestionTh: "ทำไม",
        edgeCaseProbeTh: "ถ้า",
        memoryTraceProbeTh: "หน่วยความจำ",
      },
      rubricWeights: {
        conceptualAccuracyMax: 4,
        edgeCaseAwarenessMax: 4,
        terminologyClarityMax: 2,
        passingScore: 8,
      },
    },
  },
};

const circuitLesson = variant(memoryLesson, (l) => {
  l.id = "stage-00-silicon-and-binary";
  l.trackId = "iot";
  l.workbenchMode = "code-and-circuit";
  l.layers.mentalModel.visualizerKind = "bits-and-ohms";
  l.misconceptions[0].hardwareSafetyOverride = true;
  l.layers.guidedLab = {
    starterCodePath: "starter.ino",
    unlockCardIds: ["CARD-HW-RESISTOR-220"],
    fallbackHints: hints,
    benchTier: 1,
    diagramPath: "../../circuits/tier1-led-btn.diagram.json",
    requiredPins: [23],
    deterministicChecks: [
      {
        id: "led-on",
        descriptionTh: "LED1 ติด",
        allowedEvidenceTiers: ["E3"],
        expectedSerialLines: ["LED ON"],
        expectedPinStates: { "23": "HIGH", "4": "INPUT_PULLUP" },
      },
    ],
  };
});

describe("LessonManifestSchema", () => {
  it("accepts a code-and-memory lesson without diagramPath and a code-and-circuit lesson", () => {
    ok(LessonManifestSchema, memoryLesson);
    ok(LessonManifestSchema, circuitLesson);
    ok(
      LessonManifestSchema,
      variant(memoryLesson, (l) => (l.layers.guidedLab.diagramPath = "flow.svg")),
    );
    ok(
      LessonManifestSchema,
      variant(memoryLesson, (l) => delete l.primmWarmup.parsons),
    );
  });

  it.each([
    ["unknown workbenchMode", (l: Draft) => (l.workbenchMode = "code-and-breadboard")],
    ["memory lab carrying circuit fields", (l: Draft) => (l.layers.guidedLab.requiredPins = [23])],
    ["missing Mastery Tier 3", (l: Draft) => delete l.masteryTiers.tier3],
    ["missing PRIMM predict", (l: Draft) => delete l.primmWarmup.predict],
    [
      "Parsons with fewer than 3 lines",
      (l: Draft) => (l.primmWarmup.parsons.solutionLines = ["a", "b"]),
    ],
    ["misconception id format", (l: Draft) => (l.misconceptions[0].id = "MC-1")],
    ["empty misconceptions", (l: Draft) => (l.misconceptions = [])],
    ["cross-language link without idiom", (l: Draft) => delete l.crossLanguageLinks[0].idiom],
    ["empty crossLanguageLinks", (l: Draft) => (l.crossLanguageLinks = [])],
    [
      "missing fallback hint tier 2",
      (l: Draft) => delete l.layers.guidedLab.fallbackHints.tier2PinpointTh,
    ],
    [
      "rubric passing score not 8",
      (l: Draft) => (l.layers.professorDefense.rubricWeights.passingScore = 7),
    ],
    [
      "evidence tier E5",
      (l: Draft) => (l.layers.guidedLab.deterministicChecks[0].allowedEvidenceTiers = ["E5"]),
    ],
    [
      "no evidence tier",
      (l: Draft) => (l.layers.guidedLab.deterministicChecks[0].allowedEvidenceTiers = []),
    ],
    [
      "memory check without expectedStdout",
      (l: Draft) => delete l.layers.guidedLab.deterministicChecks[0].expectedStdout,
    ],
    ["UTC createdAt", (l: Draft) => (l.createdAt = "2026-12-09T15:44:45Z")],
    ["impossible date", (l: Draft) => (l.updatedAt = "2026-02-30T10:00:00+07:00")],
    ["stage 11", (l: Draft) => (l.stageNumber = 11)],
    [
      "absolute starterCodePath",
      (l: Draft) => (l.layers.guidedLab.starterCodePath = "/Users/x/starter.c"),
    ],
    ["unlock id not CARD-", (l: Draft) => (l.layers.guidedLab.unlockCardIds = ["card-printf"])],
    ["unknown visualizer", (l: Draft) => (l.layers.mentalModel.visualizerKind = "3d-hologram")],
    ["typo'd extra key", (l: Draft) => (l.layers.guidedLab.starterCodePth = "starter.c")],
  ])("rejects a memory lesson with %s", (_, edit) =>
    bad(LessonManifestSchema, variant(memoryLesson, edit)),
  );

  it("accepts stages 9 and 10 with matching MC-S9/MC-S10 ids", () => {
    for (const stage of [9, 10]) {
      ok(
        LessonManifestSchema,
        variant(memoryLesson, (l) => {
          l.stageNumber = stage;
          l.misconceptions[0].id = `MC-S${stage}-01`;
        }),
      );
    }
  });

  it("accepts flat .c/.h companion files and network checks on lessons and exercises", () => {
    ok(
      LessonManifestSchema,
      variant(circuitLesson, (l) => {
        l.layers.guidedLab.files = { "secrets.h": "#define X 1\n", "math_utils.c": "int f(){return 1;}" };
        l.layers.guidedLab.solutionFiles = { "secrets.h": "#define X 2\n" };
        l.layers.guidedLab.deterministicChecks[0].blynkInputs = [
          { kind: "virtual", pin: 0, value: 1, atMs: 10 },
          { kind: "digital", pin: 2, value: 0 },
          { kind: "analog", pin: 4, value: "512" },
        ];
        l.layers.guidedLab.deterministicChecks[0].httpRequests = [
          { method: "GET", path: "/26/on", atMs: 0 },
        ];
        l.layers.guidedLab.deterministicChecks[0].networkExpect = [
          {
            protocol: "thingspeak",
            action: "writeField",
            field: 1,
            status: 200,
            minCount: 1,
            maxCount: 3,
            forbidWarning: "thingspeak-rate-limit",
          },
        ];
        l.exercises = [
          {
            id: "net-ex",
            titleTh: "เครือข่าย",
            kind: "nu-lab",
            starterCode: "void setup() {}",
            files: { "secrets.h": "" },
            solutionFiles: { "secrets.h": "// sol" },
            blynkInputs: [{ kind: "virtual", pin: 3, value: 1 }],
          },
        ];
      }),
    );
    for (const badName of ["../x.h", ".hidden.h", "dir/a.h", "notes.txt"]) {
      bad(
        LessonManifestSchema,
        variant(memoryLesson, (l) => (l.layers.guidedLab.files = { [badName]: "" })),
      );
    }
    bad(
      LessonManifestSchema,
      variant(circuitLesson, (l) => {
        l.layers.guidedLab.deterministicChecks[0].networkExpect = [
          { protocol: "thingspeak", action: "writeField", field: 9 },
        ];
      }),
    );
  });

  it.each([
    ["missing diagramPath", (l: Draft) => delete l.layers.guidedLab.diagramPath],
    ["bench tier 4", (l: Draft) => (l.layers.guidedLab.benchTier = 4)],
    ["GPIO 40", (l: Draft) => (l.layers.guidedLab.requiredPins = [40])],
    [
      "pin state MAYBE",
      (l: Draft) =>
        (l.layers.guidedLab.deterministicChecks[0].expectedPinStates = { "23": "MAYBE" }),
    ],
    [
      "pin key not a GPIO number",
      (l: Draft) => (l.layers.guidedLab.deterministicChecks[0].expectedPinStates = { LED: "HIGH" }),
    ],
    ["URI diagramPath", (l: Draft) => (l.layers.guidedLab.diagramPath = "file:///tmp/d.json")],
  ])("rejects a circuit lesson with %s", (_, edit) =>
    bad(LessonManifestSchema, variant(circuitLesson, edit)),
  );
});

describe("LessonManifestSchema exercises[]", () => {
  const labCheck = (lesson: Draft, minTier?: number) => ({
    ...lesson.layers.guidedLab.deterministicChecks[0],
    ...(minTier && { minTier }),
  });
  const memory = variant(memoryLesson, (l) => {
    l.exercises = [
      { id: "hello", titleTh: "ทักทาย", kind: "example", starterCode: "int main(void) {}" },
      {
        id: "average",
        titleTh: "ค่าเฉลี่ย",
        kind: "drill",
        minTier: 2,
        descriptionTh: "หาค่าเฉลี่ย",
        starterCodePath: "exercises/average.c",
        solutionCodePath: "exercises/average.solution.c",
        stdin: "1 2 3\n",
        deterministicChecks: [labCheck(l), labCheck(l, 3)],
      },
    ];
  });
  const circuit = variant(circuitLesson, (l) => {
    l.exercises = [
      {
        id: "relay-lab",
        titleTh: "รีเลย์",
        kind: "nu-lab",
        starterCode: "void setup() {}",
        solutionCode: "void setup() {}",
        requiredPins: [23, 4],
        deterministicChecks: [labCheck(l, 1)],
      },
    ];
  });

  it("accepts both workbench modes, and an absent minTier reads as tier 1", () => {
    ok(LessonManifestSchema, memory);
    ok(LessonManifestSchema, circuit);
    const { exercises } = LessonManifestSchema.parse(memory);
    expect(exercises?.map(({ minTier }) => minTier)).toEqual([1, 2]);
    expect(exercises?.[1]?.deterministicChecks?.map(({ minTier }) => minTier)).toEqual([
      undefined,
      3,
    ]);
    expect(LessonManifestSchema.parse(memoryLesson).exercises).toBeUndefined();
  });

  it("lets a guidedLab check carry minTier too", () => {
    const withTier = (minTier: number) =>
      variant(memoryLesson, (l) => (l.layers.guidedLab.deterministicChecks[0].minTier = minTier));
    ok(LessonManifestSchema, withTier(3));
    bad(LessonManifestSchema, withTier(4));
  });

  it.each([
    ["no starter at all", (e: Draft) => delete e.starterCode],
    ["blank inline starter", (e: Draft) => (e.starterCode = "  \n")],
    ["absolute starterCodePath", (e: Draft) => (e.starterCodePath = "/tmp/a.c")],
    ["id that is not kebab-case", (e: Draft) => (e.id = "Lab01_1")],
    ["unknown kind", (e: Draft) => (e.kind = "quiz")],
    ["minTier 0", (e: Draft) => (e.minTier = 0)],
    ["unknown key", (e: Draft) => (e.hint = "x")],
    ["circuit-only requiredPins", (e: Draft) => (e.requiredPins = [23])],
    ["circuit check", (e: Draft) => (e.deterministicChecks = [labCheck(circuitLesson)])],
  ])("rejects a memory exercise with %s", (_, edit) =>
    bad(
      LessonManifestSchema,
      variant(memory, (l) => edit(l.exercises[0])),
    ),
  );

  it.each([
    ["memory-only stdin", (e: Draft) => (e.stdin = "")],
    ["GPIO 40", (e: Draft) => (e.requiredPins = [40])],
    ["memory check", (e: Draft) => (e.deterministicChecks = [labCheck(memoryLesson)])],
  ])("rejects a circuit exercise with %s", (_, edit) =>
    bad(
      LessonManifestSchema,
      variant(circuit, (l) => edit(l.exercises[0])),
    ),
  );

  it("accepts exerciseTag on both memory and circuit exercises and rejects unknown tags", () => {
    for (const tag of ["legacy-debug", "spec-only"] as const) {
      ok(LessonManifestSchema, variant(memory, (l) => (l.exercises[0].exerciseTag = tag)));
      ok(LessonManifestSchema, variant(circuit, (l) => (l.exercises[0].exerciseTag = tag)));
    }
    bad(LessonManifestSchema, variant(memory, (l) => (l.exercises[0].exerciseTag = "hint-free")));
    bad(LessonManifestSchema, variant(circuit, (l) => (l.exercises[0].exerciseTag = "bonus")));
  });

  it("names a duplicate exercise id at its own path", () => {
    const twice = variant(memory, (l) => (l.exercises[1].id = "hello"));
    expect(LessonManifestSchema.safeParse(twice).error?.issues).toEqual([
      expect.objectContaining({ path: ["exercises", 1, "id"], message: 'duplicate id "hello"' }),
    ]);
  });
});

describe("LanguageManifestSchema and TrackManifestSchema", () => {
  const language = {
    schemaVersion: "1.0.0",
    id: "c-cpp",
    nameEn: "C / C++",
    nameTh: "ภาษา C / C++",
    runnerAdapterId: "cpp-tracer",
    trackIds: ["university-c", "iot"],
  };
  const track = {
    schemaVersion: "1.0.0",
    id: "university-c",
    languageId: "c-cpp",
    titleEn: "Standard C",
    titleTh: "ภาษา C มาตรฐาน ม.ไทย",
    workbenchMode: "code-and-memory",
    executionProfile: "standard-c",
    moduleIds: ["stage-00-binary-ascii-stdio"],
  };

  it("accepts a hybrid track only as the hybrid/hybrid pair, and never as a runner profile", () => {
    const hybrid = { ...track, id: "nu-303203", workbenchMode: "hybrid" };
    ok(TrackManifestSchema, { ...hybrid, executionProfile: "hybrid" });
    bad(TrackManifestSchema, { ...hybrid, executionProfile: "standard-c" });
    bad(TrackManifestSchema, { ...hybrid, executionProfile: "arduino-esp32" });
    bad(TrackManifestSchema, { ...track, executionProfile: "hybrid" });
    expect(ExecutionProfileSchema.options).toEqual(["standard-c", "arduino-esp32"]);
    bad(
      LessonManifestSchema,
      variant(memoryLesson, (l) => (l.workbenchMode = "hybrid")),
    );
  });

  it("accepts the dual-track manifests", () => {
    ok(LanguageManifestSchema, language);
    ok(TrackManifestSchema, track);
    ok(TrackManifestSchema, {
      ...track,
      id: "iot",
      workbenchMode: "code-and-circuit",
      executionProfile: "arduino-esp32",
    });
  });

  it("rejects bad ids, unknown modes and missing fields", () => {
    bad(LanguageManifestSchema, { ...language, id: "C++" });
    bad(LanguageManifestSchema, { ...language, schemaVersion: "2.0.0" });
    bad(LanguageManifestSchema, { ...language, trackIds: [] });
    bad(TrackManifestSchema, { ...track, workbenchMode: "code-and-breadboard" });
    bad(TrackManifestSchema, { ...track, executionProfile: "python" });
    const { moduleIds: _, ...noModules } = track;
    bad(TrackManifestSchema, noModules);
  });

  it("rejects the two crossed mode/profile pairs", () => {
    bad(TrackManifestSchema, { ...track, executionProfile: "arduino-esp32" });
    bad(TrackManifestSchema, {
      ...track,
      workbenchMode: "code-and-circuit",
      executionProfile: "standard-c",
    });
  });
});

describe("LexiconFileSchema", () => {
  const entry = {
    id: "binary",
    termEn: "binary",
    partOfSpeech: "noun",
    stageNumber: 0,
    ipa: "/ˈbaɪ.nə.ri/",
    thaiPhonetic: "ไบ-นะ-รี",
    literalRootTh: "bi- (สอง)",
    csMeaningTh: "ระบบเลขฐานสอง",
    historyNoteTh: "ยุคทรานซิสเตอร์",
  };
  const file = (entries: unknown[]) => ({ schemaVersion: "1.0.0", languageId: "c-cpp", entries });
  const hash = "a".repeat(64);

  it("accepts entries with and without an audioAssetHash", () => {
    ok(
      LexiconFileSchema,
      file([
        entry,
        { ...entry, id: "active-low", partOfSpeech: "adjective", audioAssetHash: hash },
      ]),
    );
  });

  it.each([
    ["63-char hash", { audioAssetHash: "a".repeat(63) }],
    ["uppercase hash", { audioAssetHash: "A".repeat(64) }],
    ["non-hex hash", { audioAssetHash: "g".repeat(64) }],
    ["IPA without slashes", { ipa: "ˈbaɪ.nə.ri" }],
    ["unknown part of speech", { partOfSpeech: "adverb" }],
    ["blank Thai phonetic", { thaiPhonetic: "  " }],
  ])("rejects an entry with %s", (_, patch) =>
    bad(LexiconFileSchema, file([{ ...entry, ...patch }])),
  );

  it("rejects duplicate ids and empty files", () => {
    const result = LexiconFileSchema.safeParse(file([entry, entry]));
    expect(result.error?.issues[0]?.message).toBe('duplicate id "binary"');
    bad(LexiconFileSchema, file([]));
  });
});

describe("CardSchema", () => {
  const card = {
    schemaVersion: "1.0.0",
    id: "CARD-MEM-ALIGNMENT-44B",
    titleEn: "Struct alignment",
    titleTh: "การจัดเรียง struct",
    stageNumber: 1,
    trackIds: ["university-c", "iot"],
    evidenceTier: "E3",
    visualKind: "bit-diagram",
    summaryTh: "sizeof(struct_message) == 44",
    review: { questionTh: "ทำไม 44?", answerTh: "padding 4 ไบต์" },
  };

  it("accepts an IC-Datasheet card", () => ok(CardSchema, card));

  it.each([
    ["lowercase id", { id: "CARD-op-bitshift" }],
    ["id without CARD- prefix", { id: "OP-BITSHIFT" }],
    ["evidence tier E5", { evidenceTier: "E5" }],
    ["unknown visual", { visualKind: "hologram" }],
    ["no tracks", { trackIds: [] }],
    ["review without answer", { review: { questionTh: "q" } }],
  ])("rejects a card with %s", (_, patch) => bad(CardSchema, { ...card, ...patch }));
});

describe("CircuitDiagramSchema", () => {
  // sensor-network LAB/lab01_mqtt/src/diagram.json verbatim, author anonymized.
  const lab01 = {
    version: 1,
    author: "LAB01 author",
    editor: "wokwi",
    parts: [
      { type: "board-esp32-devkit-c-v4", id: "esp", top: 0, left: 0, attrs: {} },
      { type: "wokwi-resistor", id: "r1", top: 60, left: 140, attrs: { value: "220" } },
      { type: "wokwi-led", id: "led1", top: 120, left: 140, attrs: { color: "red" } },
    ],
    connections: [
      ["esp:TX", "\u0024serial:rx", "", []],
      ["esp:RX", "\u0024serial:tx", "", []],
      ["esp:23", "r1:1", "green", ["v0"]],
      ["r1:2", "led1:A", "green", ["v0"]],
      ["esp:GND.1", "led1:C", "black", ["v0"]],
    ],
    dependencies: {},
  };

  it("accepts the LAB01 diagram.json", () => ok(CircuitDiagramSchema, lab01));

  it("accepts the fields Wokwi lets authors omit", () => {
    ok(CircuitDiagramSchema, {
      version: 1,
      author: "",
      editor: "wokwi",
      parts: [{ type: "wokwi-led", id: "led1" }],
      connections: [["led1:A", "led1:C", "black"]],
    });
  });

  it("names duplicate part ids and undeclared endpoint parts", () => {
    const duplicate = variant(lab01, (d) => (d.parts[2].id = "r1"));
    expect(CircuitDiagramSchema.safeParse(duplicate).error?.issues.map((i) => i.message)).toContain(
      'duplicate id "r1"',
    );
    const ghost = variant(lab01, (d) => (d.connections[2][1] = "r9:1"));
    expect(CircuitDiagramSchema.safeParse(ghost).error?.issues[0]?.message).toBe(
      'endpoint "r9:1" references undeclared part "r9"',
    );
  });

  it.each([
    ["version 2", (d: Draft) => (d.version = 2)],
    ["unknown part type", (d: Draft) => (d.parts[0].type = "wokwi-relay-module")],
    ["numeric attr", (d: Draft) => (d.parts[1].attrs.value = 220)],
    ["2-item connection", (d: Draft) => (d.connections[0] = ["esp:TX", "\u0024serial:rx"])],
    ["5-item connection", (d: Draft) => d.connections[2].push("extra")],
    ["endpoint without a pin", (d: Draft) => (d.connections[2][0] = "esp")],
    ["endpoint with an empty pin", (d: Draft) => (d.connections[2][0] = "esp:")],
    ["endpoint without a part", (d: Draft) => (d.connections[2][0] = ":23")],
    ["non-LAB01 serial endpoint", (d: Draft) => (d.connections[0][1] = "\u0024serialMonitor:RX")],
    ["part id with a space", (d: Draft) => (d.parts[0].id = "esp 32")],
    ["no parts", (d: Draft) => (d.parts = [])],
    ["other editor", (d: Draft) => (d.editor = "fritzing")],
  ])("rejects a diagram with %s", (_, edit) => bad(CircuitDiagramSchema, variant(lab01, edit)));

  it.each([
    "wokwi-potentiometer",
    "wokwi-photoresistor-sensor",
    "wokwi-lcd1602",
    "wokwi-lcd2004",
    "wokwi-ks2e-m-dc5",
    "cp-opto-relay",
    "cp-diode-1n4007",
    "cp-l298n",
    "cp-dc-motor",
  ])("accepts the Bench Tier 2 part %s (DR-W6-001)", (type) =>
    ok(
      CircuitDiagramSchema,
      variant(lab01, (d) => d.parts.push({ type, id: "tier2" })),
    ),
  );
});

describe("wokwiPinForGpio (one alias map for the verifier, HAL and exporter)", () => {
  it("names UART0, input-only and flash pins as Wokwi does, and the rest by number", () => {
    const named = { 1: "TX", 3: "RX", 36: "VP", 39: "VN", 6: "CLK", 7: "D0", 8: "D1", 9: "D2" };
    for (const [gpio, pin] of Object.entries({ ...named, 10: "D3", 11: "CMD" }))
      expect(wokwiPinForGpio(Number(gpio))).toBe(pin);
    for (const gpio of [0, 4, 21, 23, 34, 35]) expect(wokwiPinForGpio(gpio)).toBe(String(gpio));
  });

  it("covers the 32 header GPIOs once each and nothing else", () => {
    const pins = Array.from({ length: 48 }, (_, gpio) => wokwiPinForGpio(gpio)).filter(Boolean);
    expect(pins).toHaveLength(32);
    expect(new Set(pins).size).toBe(32);
    for (const gpio of [-1, 20, 24, 28, 37, 38, 40, 1.5, Number.NaN])
      expect(wokwiPinForGpio(gpio)).toBeNull();
  });
});

describe("IngestionLedgerSchema", () => {
  const STATES = ["queued", "analyzing", "verified", "ingested", "superseded"];
  const ledger = {
    schema_version: "1.0.0",
    updated_at: "2026-12-04T03:40:27+07:00",
    allowed_states: STATES,
  };
  const queued = {
    id: "RAW-20261204-001",
    filename: "lab01_mqtt_report.bundle",
    sha256: "2b6dbe899a8667b6429a8f0ad11070c74d06088fbe31ae9f28add92c61d1d3ad",
    state: "queued",
    agent_id: "ingest-curriculum-worker",
    evidence_tier: "E2",
    source_origin: "senior-subject/sensor-network/LAB/lab01_mqtt/",
    source_url: "local://senior-subject/sensor-network/LAB/lab01_mqtt/REPORT.md",
    queued_at: "2026-12-04T03:10:00+07:00",
  };
  const ingested = {
    ...queued,
    id: "RAW-20261204-002",
    state: "ingested",
    verified_at: "2026-12-04T03:22:15+07:00",
    ingested_at: "2026-12-04T03:25:40+07:00",
    target_files: ["content/languages/c-cpp/lexicon/embedded-iot.yaml"],
    changelog_entry: "docs/changelog/2026-12/2026-12-04-0325-ingest-lab01-mqtt.md",
  };

  it("accepts the empty ledger shipped in raw/ and a queued + ingested item", () => {
    ok(IngestionLedgerSchema, { ...ledger, items: [] });
    ok(IngestionLedgerSchema, { ...ledger, items: [queued, ingested] });
  });

  it.each([
    ["unknown state", [{ ...queued, state: "done" }]],
    ["verified item without verified_at", [{ ...queued, state: "verified" }]],
    ["ingested item without changelog_entry", [{ ...ingested, changelog_entry: undefined }]],
    ["ingested item without target files", [{ ...ingested, target_files: [] }]],
    [
      "changelog_entry outside a monthly folder",
      [{ ...ingested, changelog_entry: "docs/changelog/entries/x.md" }],
    ],
    ["bad sha256", [{ ...queued, sha256: "abc" }]],
    ["bad id", [{ ...queued, id: "RAW-1" }]],
    ["duplicate ids", [queued, queued]],
  ])("rejects a ledger with %s", (_, items) => bad(IngestionLedgerSchema, { ...ledger, items }));

  it("rejects reordered or missing allowed_states", () => {
    bad(IngestionLedgerSchema, { ...ledger, items: [], allowed_states: [...STATES].reverse() });
    bad(IngestionLedgerSchema, { ...ledger, items: [], allowed_states: STATES.slice(0, 4) });
  });
});

describe("EvidenceTierSchema", () => {
  it("allows exactly E1–E4", () => {
    expect(EvidenceTierSchema.options).toEqual(["E1", "E2", "E3", "E4"]);
  });
});

describe("JSON Schema export", () => {
  it("emits Draft 2020-12 for every schema", () => {
    for (const [name, schema] of Object.entries(JSON_SCHEMAS)) {
      expect(schema.toJSONSchema().$schema, name).toBe(
        "https://json-schema.org/draft/2020-12/schema",
      );
    }
  });

  it("requires diagramPath only in the code-and-circuit branch of lesson", () => {
    const branches = JSON_SCHEMAS.lesson.toJSONSchema().oneOf as Draft[];
    const required = (mode: string) =>
      branches.find((b) => b.properties.workbenchMode.const === mode).properties.layers.properties
        .guidedLab.required as string[];
    expect(required("code-and-circuit")).toContain("diagramPath");
    expect(required("code-and-memory")).not.toContain("diagramPath");
  });
});

describe("dependency purity", () => {
  it("core validators import only zod and sibling modules", () => {
    const dir = new URL("./", import.meta.url);
    for (const file of readdirSync(dir).filter(
      (f) => f.endsWith(".ts") && !f.endsWith(".test.ts"),
    )) {
      const source = readFileSync(new URL(file, dir), "utf8");
      const statements = /^\s*(?:import|export)\b[^;]*?\bfrom\s+"([^"]+)"|^\s*import\s+"([^"]+)"/gm;
      const specifiers = [...source.matchAll(statements)].map((m) => m[1] ?? m[2]);
      expect(specifiers.length, file).toBeGreaterThan(0);
      expect(source, `${file} uses a dynamic import or require`).not.toMatch(
        /\bimport\(|\brequire\(/,
      );
      for (const spec of specifiers)
        expect(spec, `${file} imports ${spec}`).toMatch(/^(?:zod|\.\/[a-z-]+\.ts)$/);
    }
  });
});
