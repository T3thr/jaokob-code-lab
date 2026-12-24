import { LessonManifestSchema } from "@cp/curriculum-schema";
import { describe, expect, it } from "vitest";
import { loadLesson } from "@/lib/curriculum";
import { toClientLesson } from "./types";

describe("toClientLesson()", () => {
  it.each([
    ["university-c", "stage-00-binary-ascii-stdio"],
    ["iot", "stage-00-silicon-and-binary"],
  ])("sends no hint and no exercise solution of a %s lesson to the browser", (track, module) => {
    const { lesson } = loadLesson("c-cpp", track, module);
    const base = { titleTh: "ลองเอง", starterCode: "// STARTER" };
    const withExercises = LessonManifestSchema.parse({
      ...lesson,
      exercises: [
        { ...base, id: "inline", kind: "example", solutionCode: "// SECRET-SOLUTION" },
        { ...base, id: "from-file", kind: "drill", minTier: 2, solutionCodePath: "exercises/SECRET-SOLUTION.c" },
      ],
    });
    const client = toClientLesson(withExercises);
    expect(client.exercises.map(({ id, minTier, starterCode }) => [id, minTier, starterCode])).toEqual([
      ["inline", 1, "// STARTER"],
      ["from-file", 2, "// STARTER"],
    ]);
    // What crosses the RSC boundary is this object, serialized whole.
    expect(JSON.stringify(client)).not.toMatch(/solutionCode|solutionCodePath|SECRET-SOLUTION|fallbackHints/);
    // The server's copy keeps them.
    expect(JSON.stringify(withExercises)).toContain("SECRET-SOLUTION");
  });

  it("gives a lesson without exercises an empty list", () => {
    // exercises[] is optional in the schema, though every shipped lesson now has some.
    const { exercises, ...bare } = loadLesson("c-cpp", "iot", "stage-00-silicon-and-binary").lesson;
    expect(exercises).not.toHaveLength(0);
    expect(toClientLesson(LessonManifestSchema.parse(bare)).exercises).toEqual([]);
  });
});
