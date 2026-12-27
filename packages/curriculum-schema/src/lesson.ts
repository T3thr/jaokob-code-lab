import { z } from "zod";
import { CardIdSchema } from "./card.ts";
import {
  EvidenceTierSchema,
  KebabSlugSchema,
  NonEmptyTextSchema,
  RelativePathSchema,
  SchemaVersionSchema,
  StageNumberSchema,
  Timestamp07Schema,
  uniqueIds,
} from "./common.ts";

/** One rung of the 3 Mastery Tiers (syllabus §1.2). */
export const MasteryTierSchema = z.strictObject({
  objectiveTh: NonEmptyTextSchema,
  passCriteriaTh: NonEmptyTextSchema,
});

/** Tier 1 Zero-to-Pass, Tier 2 Solid Builder, Tier 3 Career & Defense. */
export const MasteryTiersSchema = z.strictObject({
  tier1: MasteryTierSchema,
  tier2: MasteryTierSchema,
  tier3: MasteryTierSchema,
});

/** PRIMM Predict, plus an optional Parsons puzzle whose lines are stored in solution order (syllabus §4.1). */
export const PrimmWarmupSchema = z.strictObject({
  predict: z.strictObject({
    code: NonEmptyTextSchema,
    questionTh: NonEmptyTextSchema,
    expectedAnswer: NonEmptyTextSchema,
    explanationTh: NonEmptyTextSchema,
  }),
  parsons: z
    .strictObject({
      promptTh: NonEmptyTextSchema,
      solutionLines: z.array(NonEmptyTextSchema).min(3),
    })
    .optional(),
});

/** Canonical Misconception Bank entry (syllabus §4.2). */
export const MisconceptionSchema = z.strictObject({
  id: z.string().regex(/^MC-S(?:[0-9]|10)-\d{2}$/, "must look like MC-S0-01"),
  wrongBeliefTh: NonEmptyTextSchema,
  detectionSignal: NonEmptyTextSchema,
  socraticCounterQuestionTh: NonEmptyTextSchema,
  /** true: unsafe wiring, JaoKob skips Socratic questioning and warns at once (circuit-alert). */
  hardwareSafetyOverride: z.boolean().optional(),
});

/** Tier 3 Cross-Language Bridge (syllabus §4.3). */
export const CrossLanguageLinkSchema = z.strictObject({
  languageId: KebabSlugSchema,
  idiom: NonEmptyTextSchema,
  contrastTh: NonEmptyTextSchema,
});

export const FallbackHintsSchema = z.strictObject({
  tier1AnalogicalTh: NonEmptyTextSchema,
  tier2PinpointTh: NonEmptyTextSchema,
  tier3MinimalSnippetTh: NonEmptyTextSchema,
});

export const ProfessorDefenseSchema = z.strictObject({
  challengePromptTh: NonEmptyTextSchema,
  probeQuestions: z.strictObject({
    whyQuestionTh: NonEmptyTextSchema,
    edgeCaseProbeTh: NonEmptyTextSchema,
    memoryTraceProbeTh: NonEmptyTextSchema,
  }),
  rubricWeights: z.strictObject({
    conceptualAccuracyMax: z.literal(4),
    edgeCaseAwarenessMax: z.literal(4),
    terminologyClarityMax: z.literal(2),
    passingScore: z.literal(8),
  }),
});

export const VisualizerKindSchema = z.enum([
  // code-and-memory (university-c)
  "bits-and-ascii",
  "stdin-buffer",
  "branch-path",
  "call-stack",
  "multifile-linker",
  // code-and-circuit (iot)
  "bits-and-ohms",
  "stack-heap",
  "bitwise-leds",
  "fsm-timeline",
  "isr-latency",
  "l298n-hbridge",
  "adc-pwm-i2c",
  "protocol-frame",
]);

export const PinStateSchema = z.enum(["HIGH", "LOW", "PWM", "INPUT_PULLUP"]);
export type PinState = z.infer<typeof PinStateSchema>;
const GpioSchema = z.int().min(0).max(39);
/** Depth mode (1 พื้นฐาน, 2 ลงลึก, 3 มืออาชีพ) from which an exercise or a check applies. */
const DepthTierSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

// Checks live inline in lesson.yaml as the single source of truth (REPO_ARCHITECTURE §4.2); DR-W3-003 settled this, so there is no separate tests.json.
const checkBase = {
  id: KebabSlugSchema,
  descriptionTh: NonEmptyTextSchema,
  allowedEvidenceTiers: z.array(EvidenceTierSchema).min(1),
  /** Absent means every depth tier runs the check. */
  minTier: DepthTierSchema.optional(),
};

/** Standard C console check: feed stdin, compare the exact stdout (so a missing "\n" fails). */
export const MemoryCheckSchema = z.strictObject({
  ...checkBase,
  stdin: z.string(),
  expectedStdout: z.string(),
});

/** Flat companion C/header filename inside a lesson or exercise (`secrets.h`, `math_utils.c`). */
const CompanionFileNameSchema = z
  .string()
  .regex(/^(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9._-]*\.(?:c|h)$/, "must be a flat .c or .h filename");
export const CompanionFilesSchema = z.record(CompanionFileNameSchema, z.string());

export const NetworkProtocolSchema = z.enum([
  "wifi",
  "http",
  "mqtt",
  "espnow",
  "thingspeak",
  "blynk",
]);
export type NetworkProtocol = z.infer<typeof NetworkProtocolSchema>;

export const BlynkInputSchema = z.strictObject({
  kind: z.enum(["virtual", "digital", "analog"]),
  pin: GpioSchema,
  value: z.union([z.number(), z.string()]),
  atMs: z.int().min(0).optional(),
});
export type BlynkInput = z.infer<typeof BlynkInputSchema>;

export const HttpRequestInputSchema = z.strictObject({
  method: z.enum(["GET", "POST", "PUT", "DELETE"]),
  path: NonEmptyTextSchema,
  body: z.string().optional(),
  atMs: z.int().min(0).optional(),
});
export type HttpRequestInput = z.infer<typeof HttpRequestInputSchema>;

export const NetworkExpectSchema = z.strictObject({
  protocol: NetworkProtocolSchema,
  action: NonEmptyTextSchema,
  target: z.string().optional(),
  valueContains: z.string().optional(),
  field: z.int().min(1).max(8).optional(),
  status: z.int().optional(),
  minCount: z.int().min(0).optional(),
  maxCount: z.int().min(0).optional(),
  forbidWarning: z.string().optional(),
});
export type NetworkExpect = z.infer<typeof NetworkExpectSchema>;

export const CircuitCheckSchema = z.strictObject({
  ...checkBase,
  /** Bytes waiting on the Serial port at reset, for Serial.available() and Serial.read(). */
  serialInput: z.string().optional(),
  blynkInputs: z.array(BlynkInputSchema).optional(),
  httpRequests: z.array(HttpRequestInputSchema).optional(),
  networkExpect: z.array(NetworkExpectSchema).optional(),
  expectedSerialLines: z.array(z.string()),
  expectedPinStates: z.record(z.string().regex(/^(?:[0-9]|[1-3][0-9])$/), PinStateSchema),
});

const guidedLabBase = {
  starterCodePath: RelativePathSchema,
  files: CompanionFilesSchema.optional(),
  solutionFiles: CompanionFilesSchema.optional(),
  unlockCardIds: z.array(CardIdSchema),
  fallbackHints: FallbackHintsSchema,
};

export const MemoryGuidedLabSchema = z.strictObject({
  ...guidedLabBase,
  /** Optional: a console lesson needs no circuit. */
  diagramPath: RelativePathSchema.optional(),
  deterministicChecks: z.array(MemoryCheckSchema).min(1),
});

export const CircuitGuidedLabSchema = z.strictObject({
  ...guidedLabBase,
  benchTier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  diagramPath: RelativePathSchema,
  requiredPins: z.array(GpioSchema).min(1),
  deterministicChecks: z.array(CircuitCheckSchema).min(1),
});

export const ExerciseTagSchema = z.enum(["legacy-debug", "spec-only"]);
export type ExerciseTag = z.infer<typeof ExerciseTagSchema>;

const exerciseBase = {
  id: KebabSlugSchema,
  titleTh: NonEmptyTextSchema,
  kind: z.enum(["example", "modify", "drill", "challenge", "nu-lab"]),
  exerciseTag: ExerciseTagSchema.optional(),
  minTier: DepthTierSchema.default(1),
  descriptionTh: NonEmptyTextSchema.optional(),
  starterCodePath: RelativePathSchema.optional(),
  starterCode: NonEmptyTextSchema.optional(),
  files: CompanionFilesSchema.optional(),
  solutionCodePath: RelativePathSchema.optional(),
  solutionCode: NonEmptyTextSchema.optional(),
  solutionFiles: CompanionFilesSchema.optional(),
};
const hasStarter = (exercise: { starterCodePath?: string; starterCode?: string }) =>
  exercise.starterCodePath !== undefined || exercise.starterCode !== undefined;
const STARTER_REQUIRED = {
  message: "needs starterCodePath or starterCode",
  path: ["starterCode"],
};

export const MemoryExerciseSchema = z
  .strictObject({
    ...exerciseBase,
    stdin: z.string().optional(),
    deterministicChecks: z.array(MemoryCheckSchema).min(1).optional(),
  })
  .refine(hasStarter, STARTER_REQUIRED);

export const CircuitExerciseSchema = z
  .strictObject({
    ...exerciseBase,
    /** What the bench's Serial input starts with; absent, the first check's. */
    serialInput: z.string().optional(),
    /** Initial Blynk datastream inputs for the bench; absent, the first check's. */
    blynkInputs: z.array(BlynkInputSchema).optional(),
    /** Absent: the exercise uses the guidedLab's requiredPins. */
    requiredPins: z.array(GpioSchema).min(1).optional(),
    deterministicChecks: z.array(CircuitCheckSchema).min(1).optional(),
  })
  .refine(hasStarter, STARTER_REQUIRED);

const layersBase = {
  history: z.strictObject({
    eraLabel: NonEmptyTextSchema,
    mdxSectionId: KebabSlugSchema,
    sourceRefs: z.array(NonEmptyTextSchema).min(1),
  }),
  /** Ids of entries in content/languages/<lang>/lexicon/*.yaml. */
  lexicon: z.array(KebabSlugSchema).min(1),
  mentalModel: z.strictObject({
    visualizerKind: VisualizerKindSchema,
    mdxSectionId: KebabSlugSchema,
  }),
  professorDefense: ProfessorDefenseSchema,
};

const lessonBase = {
  schemaVersion: SchemaVersionSchema,
  id: KebabSlugSchema,
  languageId: KebabSlugSchema,
  trackId: KebabSlugSchema,
  moduleId: KebabSlugSchema,
  stageNumber: StageNumberSchema,
  titleTh: NonEmptyTextSchema,
  titleEn: NonEmptyTextSchema,
  createdAt: Timestamp07Schema,
  updatedAt: Timestamp07Schema,
  masteryTiers: MasteryTiersSchema,
  primmWarmup: PrimmWarmupSchema,
  misconceptions: z.array(MisconceptionSchema).min(1),
  crossLanguageLinks: z.array(CrossLanguageLinkSchema).min(1),
};

/** content/languages/<lang>/tracks/<track>/modules/<module>/lesson.yaml — 5 depth layers, per workbench mode. */
export const LessonManifestSchema = z
  .discriminatedUnion("workbenchMode", [
    z.strictObject({
      ...lessonBase,
      workbenchMode: z.literal("code-and-memory"),
      layers: z.strictObject({ ...layersBase, guidedLab: MemoryGuidedLabSchema }),
      exercises: z.array(MemoryExerciseSchema).optional(),
    }),
    z.strictObject({
      ...lessonBase,
      workbenchMode: z.literal("code-and-circuit"),
      layers: z.strictObject({ ...layersBase, guidedLab: CircuitGuidedLabSchema }),
      exercises: z.array(CircuitExerciseSchema).optional(),
    }),
  ])
  .superRefine((lesson, ctx) => {
    // Mapped to plain ids: the two branches' arrays are different types.
    uniqueIds((lesson.exercises ?? []).map(({ id }) => ({ id })), ctx, "exercises");
  });

export type LessonManifest = z.infer<typeof LessonManifestSchema>;
export type LessonExercise = NonNullable<LessonManifest["exercises"]>[number];
