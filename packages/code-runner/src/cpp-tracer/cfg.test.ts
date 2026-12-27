import { describe, expect, it } from "vitest";
import { analyzeCpp, type FunctionCfg, runCpp } from "../index.ts";

const main = (body: string) => `int main(void) {\n${body}\n}\n`;
function cfgOf(source: string, name = "main"): FunctionCfg {
  const fn = analyzeCpp(source, "standard-c")?.cfg.functions.find((f) => f.name === name);
  if (!fn) throw new Error(`no ${name}() in the graph`);
  return fn;
}
/** Edges as "from -branch-> to" over labels, in the order they were built. */
function arrows(fn: FunctionCfg) {
  const label = new Map(fn.nodes.map((node) => [node.id, node.label]));
  return fn.edges.map(
    ({ from, to, branch }) => `${label.get(from)} -${branch ?? ""}-> ${label.get(to)}`,
  );
}

describe("buildProgramCfg (FR-P26-FLOW-001)", () => {
  it("gives one blueprint per defined function, with params, spans and the source's own text", () => {
    const { functions } = analyzeCpp(
      `#define LIMIT 10
int add(int a, int *b);
int main(void) {
  int x = 1; /* one */
  return add(x,
             &x);
}
int add(int a, int *b) { return a + *b + LIMIT; }
`,
      "standard-c",
    )?.cfg ?? { functions: [] };
    expect(functions.map(({ name, returnType, params, line, endLine }) => ({ name, returnType, params, line, endLine }))).toEqual([
      { name: "main", returnType: "int", params: [], line: 3, endLine: 7 },
      {
        name: "add",
        returnType: "int",
        params: [
          { name: "a", type: "int" },
          { name: "b", type: "int *" },
        ],
        line: 8,
        endLine: 8,
      },
    ]);
    expect(functions[0]?.nodes).toEqual([
      { id: "n0", kind: "start", label: "main(void)", line: 3, endLine: 3 },
      { id: "n1", kind: "decl", label: "int x = 1", line: 4, endLine: 4, col: 3 },
      { id: "n2", kind: "return", label: "return add(x, &x)", line: 5, endLine: 6, col: 3 },
      { id: "n3", kind: "end", label: "}", line: 7, endLine: 7 },
    ]);
    // The macro keeps its name: the learner wrote LIMIT, not 10.
    expect(functions[1]?.nodes[1]?.label).toBe("return a + *b + LIMIT");
  });

  it("branches an else-if chain and joins it again", () => {
    expect(arrows(cfgOf(main("  int x = 1;\n  if (x > 2) x = 3;\n  else if (x) { x = 4; }\n  x = 5;")))).toEqual([
      "main(void) --> int x = 1",
      "int x = 1 --> if (x > 2)",
      "if (x > 2) -1-> x = 3",
      "if (x > 2) -0-> if (x)",
      "if (x) -1-> x = 4",
      "x = 3 --> x = 5",
      "x = 4 --> x = 5",
      "if (x) -0-> x = 5",
      "x = 5 --> }",
    ]);
  });

  it("loops a for through its update, with break and continue going to their own places", () => {
    const fn = cfgOf(main("  for (int i = 0; i < 9; i++) {\n    if (i == 1) continue;\n    if (i == 3) break;\n  }"));
    expect(arrows(fn)).toEqual([
      "main(void) --> int i = 0",
      "int i = 0 --> i < 9",
      "i < 9 -1-> if (i == 1)",
      "if (i == 1) -1-> continue",
      "if (i == 1) -0-> if (i == 3)",
      "if (i == 3) -1-> break",
      "if (i == 3) -0-> i++",
      "continue --> i++",
      "i++ --> i < 9",
      "i < 9 -0-> }",
      "break --> }",
    ]);
    // The tracer stops at the condition only; the init and update carry no column.
    expect(fn.nodes.filter((node) => node.col === undefined).map((node) => node.label)).toEqual(["main(void)", "int i = 0", "i++", "}"]);
  });

  it("closes while and do-while loops, and gives an endless one no false way out", () => {
    expect(arrows(cfgOf(main("  int n = 3;\n  while (n) n--;\n  do {\n    n++;\n  } while (n < 3);")))).toEqual([
      "main(void) --> int n = 3",
      "int n = 3 --> while (n)",
      "while (n) -1-> n--",
      "n-- --> while (n)",
      "while (n) -0-> n++",
      "n++ --> while (n < 3)",
      "while (n < 3) -1-> n++",
      "while (n < 3) -0-> }",
    ]);
    for (const loop of ["while (1) {}", "for (;;) {}"]) {
      const [, , ...own] = arrows(cfgOf(main(loop)));
      expect(own).toEqual([]);
    }
  });

  it("fans a switch out to its labels in order, falls through, and leaves by -1 without a default", () => {
    const body = (last: string) =>
      main(`  int k = 2;\n  switch (k) {\n    case 1:\n    case 2: k = 9;\n    ${last}: k = 7; break;\n  }\n  k = 0;`);
    expect(arrows(cfgOf(body("default")))).toEqual([
      "main(void) --> int k = 2",
      "int k = 2 --> switch (k)",
      "switch (k) -0-> case 1",
      "case 1 --> case 2",
      "switch (k) -1-> case 2",
      "case 2 --> k = 9",
      "k = 9 --> default",
      "switch (k) -2-> default",
      "default --> k = 7",
      "k = 7 --> break",
      "break --> k = 0",
      "k = 0 --> }",
    ]);
    expect(arrows(cfgOf(body("case 3")))).toContain("switch (k) --1-> k = 0");
  });

  it("sends return and exit() to the end, and keeps code nothing reaches without an arrow into it", () => {
    const fn = cfgOf(`#include <stdlib.h>\n${main("  if (1) exit(2);\n  return 0;\n  abs(1);")}`);
    expect(arrows(fn)).toEqual([
      "main(void) --> if (1)",
      "if (1) -1-> exit(2)",
      "if (1) -0-> return 0",
      "abs(1) --> }",
      "exit(2) --> }",
      "return 0 --> }",
    ]);
    expect(fn.nodes.map((node) => node.kind)).toEqual(["start", "if", "call", "return", "call", "end"]);
  });

  it("keeps a macro that hides a keyword as the learner wrote it", () => {
    const fn = cfgOf(`#define FOREVER while (1)\n${main("  FOREVER { break; }")}`);
    expect(fn.nodes.map((node) => node.label)).toEqual(["main(void)", "FOREVER", "break", "}"]);
  });

  it("is null for code that does not parse, and still draws a program whose header is missing", () => {
    const doubling = Array.from({ length: 20 }, (_, i) => `#define M${i} M${i + 1} M${i + 1}`).join("\n");
    for (const source of [
      "int main(void) { int x = ; }",
      "int main(void) {",
      "int main(void) { @ }",
      // An expansion past the limit is cut short, with no end token left to parse up to.
      `${doubling}\nint main(void) { M0; }`,
    ])
      expect(analyzeCpp(source, "standard-c")).toBeNull();
    expect(analyzeCpp(`#include <time.h>\n${main("  return 0;")}`, "standard-c")?.cfg.functions).toHaveLength(1);
    expect(analyzeCpp("", "standard-c")?.cfg.functions).toEqual([]);
  });

  it("wires goto edges to labeled statements inside the same function", () => {
    const fn = cfgOf(main("  int x = 0;\n  if (x) goto cleanup;\n  x = 1;\ncleanup:\n  return x;"));
    expect(fn.nodes.some((n) => n.kind === "goto" && n.label === "goto cleanup")).toBe(true);
    expect(fn.nodes.some((n) => n.kind === "label" && n.label === "cleanup:")).toBe(true);
    expect(arrows(fn)).toContain("goto cleanup --> cleanup:");
  });
});

describe("a trace on its blueprint", () => {
  const SOURCE = `#include <stdio.h>
int half(int n) { if (n % 2) return 3.9; else return n / 2; }
int main(void) {
  int i = 0;
  do { i++; } while (i < 2);
  for (int j = 0; j < 2; j++) { while (0); }
  switch (i) { case 1: break; case 2: i = half(4); default: ; }
  switch (i) { case 9: break; }
  return half(i + 1);
}
`;

  it("names the node, the way out of every condition and the value every call returned", () => {
    const run = runCpp({ sourceCode: SOURCE, executionProfile: "standard-c" });
    expect(run.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    const { functions } = analyzeCpp(SOURCE, "standard-c")?.cfg ?? { functions: [] };
    const labels = run.steps.flatMap((step) => {
      const node = functions
        .find((fn) => fn.name === step.function)
        ?.nodes.find(({ line, col }) => col !== undefined && line === step.line && col === step.col);
      if (step.event === "end") return [];
      return [[node?.label, step.branch, step.returns].filter((x) => x !== undefined).join(" | ")];
    });
    expect(labels).toEqual([
      "int i = 0",
      "i++",
      "while (i < 2) | 1",
      "i++",
      "while (i < 2) | 0",
      "j < 2 | 1",
      "while (0) | 0",
      "j < 2 | 1",
      "while (0) | 0",
      "j < 2 | 0",
      "switch (i) | 1",
      "i = half(4)",
      "if (n % 2) | 0",
      "return n / 2 | 2",
      "switch (i) | -1",
      "return half(i + 1) | 3",
      "if (n % 2) | 1",
      // C converts the 3.9 to the function's int.
      "return 3.9 | 3",
    ]);
  });
});
