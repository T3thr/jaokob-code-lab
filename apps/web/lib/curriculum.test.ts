import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  CurriculumError,
  historyParams,
  historyPath,
  LANGUAGES_ROOT,
  lessonParams,
  listLanguages,
  loadCards,
  loadLesson,
} from "./curriculum";

/** A disposable copy of content/languages (never inside the repo, so parallel suites cannot see it). */
const sandbox = mkdtempSync(join(tmpdir(), "cp-web-curriculum-"));
const root = join(sandbox, "languages");
cpSync(LANGUAGES_ROOT, root, { recursive: true });
const outside = join(sandbox, "outside");
mkdirSync(outside);
writeFileSync(join(outside, "secret.c"), "int main(void) { return 42; }\n");
afterAll(() => rmSync(sandbox, { recursive: true, force: true }));

const status = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (error instanceof CurriculumError) return error.status;
    throw error;
  }
  return 200;
};

describe("dynamic discovery of content/languages", () => {
  it("finds c-cpp with its 29 lessons on 3 tracks and skips _template, dotfiles and symlinks", () => {
    mkdirSync(join(root, ".hidden"));
    mkdirSync(join(root, "Not_A_Slug"));
    symlinkSync(join(root, "c-cpp"), join(root, "linked-lang"));
    expect(listLanguages(root)).toEqual(["c-cpp"]);
    expect(lessonParams(root)).toHaveLength(29);
    expect(lessonParams(root).map((p) => p.track)).toEqual([
      ...Array(9).fill("university-c"),
      ...Array(9).fill("iot"),
      ...Array(11).fill("nu-303203"),
    ]);
    expect(historyParams(root)).toEqual([{ lang: "c-cpp", story: "00-silicon-to-c" }]);
  });

  it("loads a lesson with its 5 layers, starter, lexicon, cards and track navigation", () => {
    const bundle = loadLesson("c-cpp", "iot", "stage-00-silicon-and-binary", root);
    expect(bundle.lesson.id).toBe("iot-stage-00-silicon-and-binary");
    expect(Object.keys(bundle.lesson.layers).sort()).toEqual([
      "guidedLab",
      "history",
      "lexicon",
      "mentalModel",
      "professorDefense",
    ]);
    expect(bundle.starterCode).toContain("void setup()");
    expect(bundle.lexicon.map((e) => e.id)).toEqual(bundle.lesson.layers.lexicon);
    expect(bundle.unlockCards.map((c) => c.id)).toEqual(["CARD-HW-RESISTOR-220", "CARD-TYPE-BIT-BYTE"]);
    expect(bundle.trackLessons.map((l) => l.stageNumber)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(bundle.mdxPath).toBe("c-cpp/tracks/iot/modules/stage-00-silicon-and-binary/lesson.mdx");
    expect(loadCards("c-cpp", root)).toHaveLength(30);
  });
});

describe("slug validation (400) and containment (404)", () => {
  it.each([
    ["..", "iot", "stage-00-silicon-and-binary"],
    ["c-cpp", "..%2F..%2F_template", "stage-00-silicon-and-binary"],
    ["c-cpp", "iot", "../../_template"],
    ["c-cpp", "iot", "..%2F..%2F_template"],
    ["c-cpp", "iot", ".hidden"],
    ["c-cpp", "iot", "Stage-00"],
    ["c-cpp", "iot", "a/b"],
    ["c-cpp", "iot", ""],
    ["c-cpp", "iot", 7],
    ["_template", "iot", "stage-00-silicon-and-binary"],
  ])("rejects %s/%s/%s with 400", (lang, track, lesson) => {
    expect(status(() => loadLesson(lang, track, lesson, root))).toBe(400);
  });

  it.each([
    ["python", "iot", "stage-00-silicon-and-binary"],
    ["c-cpp", "rust", "stage-00-silicon-and-binary"],
    ["c-cpp", "iot", "stage-09-unknown"],
    ["c-cpp", "iot", "stage-00-binary-ascii-stdio"],
    ["linked-lang", "iot", "stage-00-silicon-and-binary"],
  ])("answers 404 for unknown or unlisted %s/%s/%s", (lang, track, lesson) => {
    expect(status(() => loadLesson(lang, track, lesson, root))).toBe(404);
  });

  it("refuses a lesson file that a symlink points outside the language folder", () => {
    const dir = join(root, "c-cpp/tracks/university-c/modules/stage-00-binary-ascii-stdio");
    rmSync(join(dir, "starter.c"));
    symlinkSync(join(outside, "secret.c"), join(dir, "starter.c"));
    expect(status(() => loadLesson("c-cpp", "university-c", "stage-00-binary-ascii-stdio", root))).toBe(404);
  });

  it("refuses a dangling lesson.mdx symlink and a missing history story", () => {
    const dir = join(root, "c-cpp/tracks/iot/modules/stage-01-types-and-memory");
    rmSync(join(dir, "lesson.mdx"));
    symlinkSync(join(outside, "missing.mdx"), join(dir, "lesson.mdx"));
    expect(status(() => loadLesson("c-cpp", "iot", "stage-01-types-and-memory", root))).toBe(404);
    expect(historyPath("c-cpp", "00-silicon-to-c", root)).toBe("c-cpp/history/00-silicon-to-c.mdx");
    expect(status(() => historyPath("c-cpp", "99-missing", root))).toBe(404);
    expect(status(() => historyPath("c-cpp", "../lexicon/core-cpp", root))).toBe(400);
  });

  it("reads an exercise's starter file into starterCode, and never through a symlink out of the folder", () => {
    const dir = join(root, "c-cpp/tracks/university-c/modules/stage-02-operators-branching");
    mkdirSync(join(dir, "exercises"), { recursive: true });
    writeFileSync(join(dir, "exercises/first.c"), "// from the file\n");
    // The lesson's own exercises, its last key, give way to these two.
    const manifest = join(dir, "lesson.yaml");
    writeFileSync(
      manifest,
      `${readFileSync(manifest, "utf8").split(/^exercises:$/m)[0]}
exercises:
  - { id: from-file, titleTh: จากไฟล์, kind: drill, starterCodePath: exercises/first.c }
  - { id: inline, titleTh: ในบรรทัด, kind: example, starterCode: "// inline" }
`,
    );
    const load = () => loadLesson("c-cpp", "university-c", "stage-02-operators-branching", root);
    expect(load().lesson.exercises?.map((exercise) => exercise.starterCode)).toEqual(["// from the file\n", "// inline"]);
    rmSync(join(dir, "exercises/first.c"));
    symlinkSync(join(outside, "secret.c"), join(dir, "exercises/first.c"));
    expect(status(load)).toBe(404);
  });
});
