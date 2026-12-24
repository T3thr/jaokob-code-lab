import { describe, expect, it } from "vitest";
import type { LessonProgress } from "./db";
import { achieved, resumeIndex, stageState } from "./mastery";

const row = (fields: Omit<LessonProgress, "key">): LessonProgress => ({ key: "k", ...fields });
const passed = (lastVisitedAt?: number) => row({ checksPassedAt: 1, lastVisitedAt });

describe("mastery read from the ledger (FR-P25-GAM-001)", () => {
  it("counts a v1 row, which has no milestones, by its own fields", () => {
    const v1 = row({ targetTier: 2, predictDone: true, parsonsDone: true, checksPassedAt: 1, defenseSealedAt: 2 });
    expect([...achieved(v1, true)]).toEqual(["warmup-done", "checks-passed", "defense-sealed"]);
    expect(achieved(row({ predictDone: true }), true).size).toBe(0);
    expect([...achieved(row({ predictDone: true }), false)]).toEqual(["warmup-done"]);
  });

  it("names a stage's state; opening it or choosing a goal is not starting it", () => {
    expect([undefined, row({ targetTier: 3, lastVisitedAt: 9 })].map(stageState)).toEqual(["new", "new"]);
    expect(stageState(row({ milestones: ["memory-inspected"] }))).toBe("started");
    expect(stageState(row({ checksPassedAt: 1 }))).toBe("passed");
    expect(stageState(row({ checksPassedAt: 1, defenseSealedAt: 2 }))).toBe("sealed");
  });

  it.each([
    ["nothing started", [undefined, row({ lastVisitedAt: 5 })], null],
    ["v1: the first unpassed stage", [passed(), undefined, passed(), undefined], 1],
    ["just passed the last opened one", [passed(3), undefined, undefined], 1],
    ["the last opened stage is not passed", [passed(3), undefined, row({ lastVisitedAt: 9 })], 2],
    ["the last opened stage was passed out of order", [undefined, passed(9), undefined], 2],
    ["only an earlier stage is left", [undefined, passed(1), passed(9)], 0],
    ["all passed: the last opened one", [passed(9), passed(1)], 0],
    ["all passed in v1: the final stage", [passed(), passed()], 1],
  ])("continues at the right stage: %s", (_name, rows, index) => {
    expect(resumeIndex(rows)).toBe(index);
  });
});
