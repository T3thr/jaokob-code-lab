import { analyzeCpp, runCpp } from "@cp/code-runner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CODEX, CODEX_CATEGORIES, codexTitles, codexUnlocks, filterCodex } from "./codex";
import type { Sandbox } from "./db";
import { SANDBOX_KEPT, SANDBOX_NOW, SANDBOX_STARTER, seedSandbox } from "./sandbox";

const rows = vi.hoisted(() => new Map<string, Omit<Sandbox, "id" | "updatedAt">>());
vi.mock("./db", () => ({
  learnerStore: () => ({
    loadSandbox: async (id: string) => rows.get(id),
    saveSandbox: async (id: string, row: Omit<Sandbox, "id" | "updatedAt">) => void rows.set(id, row),
  }),
}));
beforeEach(() => rows.clear());

const item = (id: string) => {
  const found = CODEX.find((entry) => entry.id === id);
  if (!found) throw new Error(`no ${id} in the catalog`);
  return found;
};

describe("the Codex catalog (FR-P26-CDX-001)", () => {
  it("holds 80 to 100 entries over all five categories, with no symbol claimed twice", () => {
    expect(CODEX.length).toBeGreaterThanOrEqual(80);
    expect(CODEX.length).toBeLessThanOrEqual(100);
    expect(new Set(CODEX.map((entry) => entry.category))).toEqual(new Set(CODEX_CATEGORIES.map(({ id }) => id)));
    const symbols = CODEX.flatMap((entry) => [entry.id, ...(entry.also ?? [])]);
    expect(new Set(symbols).size).toBe(symbols.length);
    for (const entry of CODEX) expect(entry.id.startsWith(`${entry.category}:`)).toBe(true);
  });

  it.each(CODEX.map((entry) => [entry.id, entry] as const))("%s: its starter runs clean and really uses it", (_, entry) => {
    const { mode, compatMode, code, stdin } = entry.starter;
    const result = runCpp({ sourceCode: code, executionProfile: mode, compatMode, stdin });
    expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    expect(result.terminatedByGuard).toBeNull();
    expect(result.steps.length).toBeGreaterThan(1);
    expect(analyzeCpp(code, mode, compatMode)?.symbols.map(({ id }) => id)).toContain(entry.id);
  });

  it("keeps its Thai copy inside the house rules", () => {
    for (const entry of CODEX) {
      const copy = `${entry.title} ${entry.meaningTh} ${entry.explainTh}`;
      expect(copy, entry.id).toMatch(/[ก-๙]/);
      expect(copy, entry.id).not.toMatch(/[\u0024\u2014!]{1}(?![=\s])|ครับ|ค่ะ|[.]$/);
      expect(entry.meaningTh.length, entry.id).toBeLessThanOrEqual(32);
      expect(entry.explainTh.length, entry.id).toBeLessThanOrEqual(150);
    }
  });
});

describe("codexUnlocks()", () => {
  const KEY = "c-cpp/university-c/stage-02-operators-branching";

  it("names each entry once, with the lesson and the first line that used it", () => {
    const code = '#include <stdio.h>\nint main(void) {\n  int i = 3;\n  i--;\n  i++;\n  if (i > 1 && i < 9) printf("%d", i); // while\n  return 0;\n}\n';
    const unlocks = codexUnlocks(code, "standard-c", "strict", KEY);
    expect(unlocks.map(({ id, firstSnippet }) => [id, firstSnippet])).toEqual([
      ["preprocessor:#include", "#include <stdio.h>"],
      ["preprocessor:<stdio.h>", "#include <stdio.h>"],
      ["keywords:int", "int main(void) {"],
      ["keywords:void", "int main(void) {"],
      // `--` came first; it belongs to the `++` entry.
      ["operators:++", "i--;"],
      ["keywords:if", 'if (i > 1 && i < 9) printf("%d", i); // while'],
      ["operators:&&", 'if (i > 1 && i < 9) printf("%d", i); // while'],
      ["operators:<", 'if (i > 1 && i < 9) printf("%d", i); // while'],
      ["stdlib:printf", 'if (i > 1 && i < 9) printf("%d", i); // while'],
      ["keywords:return", "return 0;"],
    ]);
    expect(unlocks.every((unlock) => unlock.firstLessonKey === KEY)).toBe(true);
    expect(codexTitles(["operators:++", "gone:entry", "stdlib:printf"])).toEqual(["++  --", "printf()"]);
  });

  it("has nothing for code that does not parse", () => {
    expect(codexUnlocks("int main(", "standard-c", "strict", KEY)).toEqual([]);
  });
});

describe("filterCodex()", () => {
  const owned = new Set(["keywords:for", "stdlib:printf", "hardware:delay"]);
  const ids = (filter: Partial<Parameters<typeof filterCodex>[1]>) =>
    filterCodex(owned, { category: "all", status: "all", query: "", ...filter }).map((entry) => entry.id);

  it("combines category, status and search", () => {
    expect(ids({})).toHaveLength(CODEX.length);
    expect(ids({ status: "unlocked" })).toEqual(["keywords:for", "stdlib:printf", "hardware:delay"]);
    expect(ids({ status: "locked" })).toHaveLength(CODEX.length - 3);
    expect(ids({ status: "unlocked", category: "stdlib" })).toEqual(["stdlib:printf"]);
    expect(ids({ query: "PRINTF " })).toContain("stdlib:printf");
    expect(ids({ query: "จำนวนเต็ม", category: "keywords" })).toContain("keywords:int");
    expect(ids({ query: "calloc" })).toEqual(["stdlib:malloc"]);
    expect(ids({ query: "ไม่มีคำนี้แน่" })).toEqual([]);
  });

  it("finds a locked entry only by what it shows", () => {
    // "ปุ่ม" is in the explanation of delay (unlocked) and of digitalRead (locked).
    expect(ids({ query: "ปุ่ม" })).toEqual(["hardware:delay"]);
  });
});

describe("seedSandbox()", () => {
  it("puts the starter in, with its machine and dialect", async () => {
    await seedSandbox(item("hardware:D0-D8"));
    expect(rows.get(SANDBOX_NOW)).toMatchObject({ mode: "arduino-esp32", compatMode: "nu-303203" });
    await seedSandbox(item("stdlib:scanf"));
    expect(rows.get(SANDBOX_NOW)).toMatchObject({ mode: "standard-c", compatMode: "strict", stdin: "21\n" });
    expect(rows.has(SANDBOX_KEPT)).toBe(false);
  });

  it("keeps the learner's own code, and a second starter never pushes it out", async () => {
    rows.set(SANDBOX_NOW, { mode: "standard-c", compatMode: "strict", code: "// mine", stdin: "7" });
    await seedSandbox(item("keywords:for"));
    await seedSandbox(item("keywords:while"));
    expect(rows.get(SANDBOX_KEPT)).toEqual({ mode: "standard-c", compatMode: "strict", code: "// mine", stdin: "7" });
    expect(rows.get(SANDBOX_NOW)?.code).toBe(item("keywords:while").starter.code);
    rows.set(SANDBOX_NOW, { mode: "standard-c", code: SANDBOX_STARTER["standard-c"], stdin: "" });
    await seedSandbox(item("keywords:if"));
    expect(rows.get(SANDBOX_KEPT)?.code).toBe("// mine");
  });
});
