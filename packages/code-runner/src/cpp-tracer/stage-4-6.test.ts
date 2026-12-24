import { describe, expect, it } from "vitest";
import type { RunResult } from "../core/port.ts";
import { HEAP_SNAPSHOT_CELLS, MAX_HEAP_BYTES } from "./interpreter.ts";
import { runCpp } from "./run.ts";

const c = (sourceCode: string, stdin = "") =>
  runCpp({ executionProfile: "standard-c", sourceCode, stdin });
const errors = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "error");
const warnings = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "warning");
const HEAD = "#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n";
/** Body lines start on line 5. */
const main = (body: string, before = "") =>
  `${HEAD}${before}int main(void) {\n${body}\n  return 0;\n}\n`;

describe("pointers (Stage 4)", () => {
  it("reads and writes through *p and passes by pointer", () => {
    const r = c(
      main(
        `  int a = 3, b = 4;\n  swap(&a, &b);\n  int *p = &a;\n  *p += 10;\n  printf("%d %d\\n", a, b);`,
        "void swap(int *x, int *y) {\n  int t = *x;\n  *x = *y;\n  *y = t;\n}\n",
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("14 3\n");
  });

  it("walks an array with p + k, p++ and p - q, and allows one past the end", () => {
    const r = c(
      main(`  int a[4] = {1, 2, 3, 4};
  int sum = 0;
  for (int *p = a; p < a + 4; p++) sum += *p;
  int *end = &a[4];
  printf("%d %d %d\\n", sum, *(a + 2), (int)(end - a));`),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("10 3 4\n");
  });

  it("stops at a dereference one past the end and at arithmetic beyond it", () => {
    expect(errors(c(main(`  int a[2] = {1, 2};\n  int *p = a + 2;\n  printf("%d", *p);`)))).toEqual(
      [expect.objectContaining({ code: "array-bounds", line: 7 })],
    );
    expect(errors(c(main(`  int a[2] = {1, 2};\n  int *p = a + 3;`)))).toEqual([
      expect.objectContaining({ code: "pointer-bounds", line: 6 }),
    ]);
  });

  it("treats NULL as false, compares it, and aborts on a NULL dereference", () => {
    const ok = c(main(`  int *p = NULL;\n  if (!p && p == 0) printf("null\\n");`));
    expect(ok.diagnostics).toEqual([]);
    expect(ok.stdout).toBe("null\n");
    const crash = c(main(`  int *p = NULL;\n  *p = 1;`));
    expect(errors(crash)).toEqual([expect.objectContaining({ code: "null-dereference", line: 6 })]);
  });

  it("follows p->field through structs and pointer-to-pointer", () => {
    const r = c(
      main(
        `  struct Student s = {"Ann", 81};\n  struct Student *p = &s;\n  int **pp;\n  int *score = &p->score;\n  pp = &score;\n  **pp += 1;\n  printf("%s %d\\n", p->name, s.score);`,
        "struct Student {\n  char name[8];\n  int score;\n};\n",
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("Ann 82\n");
  });

  it("calls through function pointers, typedefs and tables of callbacks", () => {
    const r = c(
      main(
        `  int (*ops[2])(int, int) = {add, mul};\n  Op pick = mul;\n  printf("%d %d %d\\n", apply(add, 2, 3), ops[1](4, 5), (*pick)(6, 7));`,
        "typedef int (*Op)(int, int);\nint add(int a, int b) { return a + b; }\nint mul(int a, int b) { return a * b; }\nint apply(Op f, int a, int b) { return f(a, b); }\n",
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("5 20 42\n");
  });

  it("reports a dangling pointer to a local that went out of scope", () => {
    const r = c(
      main(
        `  int *p = make();\n  printf("%d", *p);`,
        "int *make(void) {\n  int x = 5;\n  return &x;\n}\n",
      ),
    );
    expect(errors(r)).toEqual([expect.objectContaining({ code: "dangling-pointer", line: 10 })]);
  });

  it("shows pointer values in memory snapshots as &target or NULL", () => {
    const r = c(main(`  int x = 1;\n  int *p = &x;\n  int *q = NULL;`));
    const locals = r.memorySnapshots.at(-2)?.callStack[0]?.locals ?? [];
    expect(locals.find((v) => v.name === "p")).toMatchObject({
      type: "int *",
      size: 4,
      value: "&x",
    });
    expect(locals.find((v) => v.name === "q")?.value).toBe("NULL");
  });
});

describe("static locals and enum (Stage 5)", () => {
  it("keeps a static local across calls, zero-initialized once", () => {
    const r = c(
      main(
        `  tick();\n  tick();\n  printf("%d\\n", tick());`,
        "int tick(void) {\n  static int count;\n  count++;\n  return count;\n}\n",
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("3\n");
  });

  it("numbers enumerators from 0, continues after = and switches on them", () => {
    const r = c(
      main(
        `  enum State s = RUN;\n  switch (s) {\n  case RUN: printf("%d %d %d\\n", IDLE, s, DONE); break;\n  default: break;\n  }`,
        "enum State { IDLE, RUN = 5, DONE };\n",
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("0 5 6\n");
  });
});

describe("<string.h> with bounds and NUL checks", () => {
  it("copies, joins, measures and compares", () => {
    const r = c(
      main(`  char a[16];
  strcpy(a, "IoT");
  strcat(a, "-lab");
  char b[4];
  strncpy(b, "ESP32", sizeof b - 1);
  b[3] = '\\0';
  printf("%s %u %s %d %d\\n", a, (unsigned)strlen(a), b, strcmp("abc", "abd") < 0, strcmp(a, "IoT-lab"));`),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("IoT-lab 7 ESP 1 0\n");
  });

  it("stops strcpy from overflowing the destination", () => {
    const r = c(main(`  char small[4];\n  strcpy(small, "overflow");`));
    expect(errors(r)).toEqual([expect.objectContaining({ code: "buffer-overflow", line: 6 })]);
  });

  it("stops strlen at an array with no '\\0'", () => {
    const r = c(main(`  char raw[3] = {'a', 'b', 'c'};\n  printf("%u", (unsigned)strlen(raw));`));
    expect(errors(r)).toEqual([expect.objectContaining({ code: "missing-nul", line: 6 })]);
  });

  it("memset and memcpy work on bytes of ints and structs, within sizeof", () => {
    const r = c(
      main(
        `  int a[3];\n  memset(a, 0, sizeof a);\n  int m[2];\n  memset(m, 0xff, sizeof m);\n  struct Pt p = {7, 9}, q;\n  memcpy(&q, &p, sizeof q);\n  printf("%d %d %d %d\\n", a[2], m[0], q.x, q.y);`,
        "struct Pt { int x; int y; };\n",
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("0 -1 7 9\n");
    const overflow = c(main(`  int a[2];\n  int b[4] = {0};\n  memcpy(a, b, sizeof b);`));
    expect(errors(overflow)).toEqual([
      expect.objectContaining({ code: "buffer-overflow", line: 7 }),
    ]);
  });
});

describe("<stdlib.h> heap, abs and exit", () => {
  it("types a malloc block by its pointer and frees it cleanly", () => {
    const r = c(
      main(`  int n = 3;
  int *a = malloc(n * sizeof *a);
  if (a == NULL) return 1;
  for (int i = 0; i < n; i++) a[i] = (i + 1) * 10;
  int *z = calloc(2, sizeof(int));
  printf("%d %d %d\\n", a[2], z[1], abs(-4));
  free(a);
  free(z);`),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("30 0 4\n");
    expect(r.exitCode).toBe(0);
  });

  it("builds and frees a linked list of self-referential structs", () => {
    const r = c(
      main(
        `  struct Node *head = NULL;
  for (int i = 1; i <= 3; i++) {
    struct Node *n = malloc(sizeof(struct Node));
    n->value = i;
    n->next = head;
    head = n;
  }
  for (struct Node *p = head; p != NULL; p = p->next) printf("%d ", p->value);
  while (head) {
    struct Node *next = head->next;
    free(head);
    head = next;
  }`,
        "struct Node {\n  int value;\n  struct Node *next;\n};\n",
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("3 2 1 ");
  });

  it("reports leaks, use after free and double free on their lines", () => {
    const leak = c(main(`  int *p = malloc(8);\n  p[0] = 1;`));
    expect(warnings(leak)).toEqual([
      expect.objectContaining({
        code: "memory-leak",
        line: 5,
        message: expect.stringContaining("8 bytes"),
      }),
    ]);
    const after = c(main(`  int *p = malloc(sizeof(int));\n  free(p);\n  *p = 2;`));
    expect(errors(after)).toEqual([expect.objectContaining({ code: "use-after-free", line: 7 })]);
    const twice = c(main(`  char *s = malloc(4);\n  free(s);\n  free(s);`));
    expect(errors(twice)).toEqual([expect.objectContaining({ code: "double-free", line: 7 })]);
  });

  it("returns NULL past the bounded heap instead of growing without limit", () => {
    const r = c(
      main(`  char *big = malloc(${MAX_HEAP_BYTES + 1});\n  printf("%d\\n", big == NULL);`),
    );
    expect(errors(r)).toEqual([]);
    expect(warnings(r)).toEqual([expect.objectContaining({ code: "heap-exhausted", line: 5 })]);
    expect(r.stdout).toBe("1\n");
  });

  it("exit(code) ends from inside a call with that status and no guard", () => {
    const r = c(
      main(
        `  check(0);\n  printf("not reached\\n");`,
        'void check(int d) {\n  if (d == 0) {\n    printf("stop\\n");\n    exit(100);\n  }\n}\n',
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("stop\n");
    expect(r.exitCode).toBe(100);
    expect(r.terminatedByGuard).toBeNull();
    expect(r.steps.at(-1)).toMatchObject({ event: "end", line: 7 });
  });

  it("reports main's return value as the exit code", () => {
    expect(c("int main(void) {\n  return 3;\n}\n").exitCode).toBe(3);
  });

  it("needs each library header in plain C", () => {
    const r = c(
      '#include <stdio.h>\nint main(void) {\n  printf("%u", (unsigned)strlen("x"));\n  return 0;\n}\n',
    );
    expect(errors(r)).toEqual([
      expect.objectContaining({
        code: "implicit-declaration",
        line: 3,
        message: expect.stringContaining("<string.h>"),
      }),
    ]);
  });
});

describe("<math.h>", () => {
  it("computes pow, sqrt and fabs in double", () => {
    const r = c(
      `#include <stdio.h>\n#include <math.h>\nint main(void) {\n  printf("%.1f %.3f %.2f\\n", pow(2, 10), sqrt(2.0), fabs(-1.25));\n  return 0;\n}\n`,
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("1024.0 1.414 1.25\n");
  });
});

describe("pointer and heap misuse is reported, never silently accepted", () => {
  it.each([
    ["integer stored into a pointer", `  int *p = 5;`, "int-conversion", 5],
    [
      "relational compare of unrelated objects",
      `  int a, b;\n  a = b = 0;\n  if (&a < &b) a = 1;`,
      "pointer-compare",
      7,
    ],
    ["free of a stack array", `  char buf[4];\n  free(buf);`, "invalid-free", 6],
    ["free of a moved heap pointer", `  int *p = malloc(8);\n  free(p + 1);`, "invalid-free", 6],
    ["NULL function pointer call", `  void (*cb)(void) = NULL;\n  cb();`, "null-dereference", 6],
    ["wild pointer read", `  int *p;\n  printf("%d", *p);`, "uninitialized", 6],
    [
      "malloc too small for its type",
      `  long long_ok = 1;\n  double *d = malloc(4);`,
      "heap-too-small",
      6,
    ],
  ])("%s", (_, body, code, line) => {
    expect(errors(c(main(body)))[0]).toMatchObject({ code, line });
  });

  it("warns when a pointer is stored into a pointer to a different type", () => {
    const r = c(main(`  char letter = 'A';\n  int *p = &letter;`));
    expect(errors(r)).toEqual([]);
    expect(warnings(r)).toEqual([
      expect.objectContaining({ code: "incompatible-pointer-types", line: 6 }),
    ]);
  });

  it("memset over part of an uninitialized int leaves it indeterminate", () => {
    const r = c(main(`  int x;\n  memset(&x, 0, 2);\n  printf("%d", x);`));
    expect(warnings(r)).toEqual([expect.objectContaining({ code: "uninitialized", line: 7 })]);
  });

  it("names heap blocks in pointer snapshots", () => {
    const r = c(main(`  int *p = malloc(2 * sizeof(int));\n  p[1] = 4;\n  free(p);`));
    const at =
      r.memorySnapshots.findLast((s) => s.callStack.length > 0)?.callStack[0]?.locals ?? [];
    expect(at.find((v) => v.name === "p")?.value).toBe("&heap#1[0]");
  });

  it("gives a static local its initializer once, not on every call", () => {
    const r = c(
      main(
        `  next();\n  printf("%d\\n", next());`,
        "int next(void) {\n  static int id = 100;\n  return id++;\n}\n",
      ),
    );
    expect(r.stdout).toBe("101\n");
  });
});

it("warns when printf %s is given NULL", () => {
  const r = c(main(`  char *name = NULL;\n  printf("%s", name);`));
  expect(warnings(r)).toEqual([expect.objectContaining({ code: "printf-null", line: 6 })]);
});

/** The step that arrives at a line, by its nth visit, with its memory snapshot. */
const at = (r: RunResult, line: number, visit = 0) => {
  const step = r.steps.filter((s) => s.line === line)[visit];
  if (!step) throw new Error(`no visit ${visit} of line ${line}`);
  return { step, heap: r.memorySnapshots[step.index]?.heap };
};

describe("heap blocks in memory snapshots (FR-P25-FLOW-001)", () => {
  it("shows blocks in allocation order, follows writes and drops a freed block", () => {
    const r = c(
      main(`  int *a = malloc(2 * sizeof(int));
  int *z = calloc(1, sizeof(int));
  a[1] = 7;
  free(a);
  z[0] = 9;
  free(z);
  printf("done\\n");`),
    );
    expect(r.diagnostics).toEqual([]);
    expect(at(r, 5).heap).toBeUndefined();
    expect(at(r, 6).heap).toEqual([
      {
        label: "heap#1",
        allocLine: 5,
        bytes: 8,
        typed: true,
        snapshot: expect.objectContaining({ name: "heap#1", type: "int[2]", size: 8 }),
      },
    ]);
    expect(at(r, 7).heap?.map((b) => [b.label, b.snapshot.value])).toEqual([
      ["heap#1", "{?, ?}"],
      ["heap#2", "{0}"],
    ]);
    expect(at(r, 8).heap?.[0]?.snapshot.children?.[1]).toMatchObject({
      name: "[1]",
      offset: 4,
      value: "7",
      bytes: [7, 0, 0, 0],
    });
    expect(at(r, 9).heap?.map((b) => b.label)).toEqual(["heap#2"]);
    expect(at(r, 10).heap?.[0]?.snapshot.value).toBe("{9}");
    // The key is absent, not undefined, so snapshots of heap-free code look as they always did.
    expect(r.memorySnapshots.filter((s) => "heap" in s)).toHaveLength(5);
    expect("heap" in (r.memorySnapshots[at(r, 11).step.index] ?? {})).toBe(false);
  });

  it("shows an unclaimed void * block as raw bytes until a type claims it", () => {
    const r = c(main(`  void *raw = malloc(4);\n  int *p = raw;\n  *p = 1;\n  free(p);`));
    expect(at(r, 6).heap?.[0]).toMatchObject({
      typed: false,
      snapshot: { type: "unsigned char[4]" },
    });
    expect(at(r, 7).heap?.[0]).toMatchObject({ typed: true, snapshot: { type: "int[1]" } });
  });

  it("links nodes through their next pointers", () => {
    const r = c(
      main(
        `  struct Node *a = malloc(sizeof *a);
  struct Node *b = malloc(sizeof *b);
  a->next = b;
  b->next = NULL;
  free(b);
  free(a);`,
        "struct Node {\n  int value;\n  struct Node *next;\n};\n",
      ),
    );
    const next = (block: number) =>
      at(r, 13).heap?.[block]?.snapshot.children?.[0]?.children?.[1]?.value;
    expect([next(0), next(1)]).toEqual(["&heap#2[0]", "NULL"]);
  });

  it("keeps earlier snapshots as they were and shares blocks no step wrote", () => {
    const r = c(
      main(`  int *p = malloc(sizeof *p);\n  *p = 1;\n  int x = 2;\n  *p = x;\n  free(p);`),
    );
    expect(at(r, 7).heap?.[0]?.snapshot.value).toBe("{1}");
    expect(at(r, 8).heap?.[0]).toBe(at(r, 7).heap?.[0]);
    expect(at(r, 9).heap?.[0]?.snapshot.value).toBe("{2}");
  });

  it("caps what one snapshot holds and says how many blocks it left out", () => {
    const big = c(main(`  int *p = malloc(1000 * sizeof(int));\n  p[0] = 1;\n  free(p);`));
    const block = at(big, 7).heap?.[0];
    expect(block).toMatchObject({ bytes: 4000, snapshot: { size: 4000 } });
    expect(block?.snapshot.children).toHaveLength(HEAP_SNAPSHOT_CELLS);
    const leak = c(main(`  while (1) {\n    malloc(8);\n  }`));
    expect(leak.terminatedByGuard).toBe("maxSteps");
    const last = leak.memorySnapshots.at(-1);
    const live = leak.steps.filter((s) => s.line === 6).length;
    expect(last?.heap?.[0]?.label).toBe("heap#1");
    expect((last?.heap?.length ?? 0) + (last?.heapOmitted ?? 0)).toBeGreaterThanOrEqual(live - 1);
    expect(last?.heap?.length).toBeLessThanOrEqual(64);
  });

  it("leaves out a struct that no longer fits instead of showing it blank (W10-03)", () => {
    const six = "struct Six {\n  int a, b, c, d, e, f;\n};\n";
    const r = c(
      main(
        `  int *fill = malloc(${HEAP_SNAPSHOT_CELLS - 4} * sizeof(int));
  struct Six *s = malloc(sizeof *s);
  s->a = 1;
  free(fill);
  s->b = 2;
  free(s);`,
        six,
      ),
    );
    const full = r.memorySnapshots[at(r, 10).step.index];
    expect(full?.heap?.map((b) => b.label)).toEqual(["heap#1"]);
    expect(full?.heapOmitted).toBe(1);
    // Freeing the first block makes room, and the struct comes back whole.
    const after = r.memorySnapshots[at(r, 12).step.index];
    expect(after?.heap?.map((b) => b.snapshot.children?.[0]?.children?.length)).toEqual([6]);
    expect(after?.heapOmitted).toBeUndefined();
  });

  it("shows a lone struct bigger than the cap, trimmed inside its arrays (W10-03)", () => {
    const r = c(
      main(
        `  struct Big *b = malloc(sizeof *b);\n  b->n = 7;\n  free(b);`,
        "struct Big {\n  char log[4000];\n  int n;\n};\n",
      ),
    );
    const block = at(r, 11).heap?.[0];
    expect(block?.snapshot.children).toHaveLength(1);
    const [log, n] = block?.snapshot.children?.[0]?.children ?? [];
    expect(log).toMatchObject({ name: "log", size: 4000 });
    expect(log?.children).toHaveLength(HEAP_SNAPSHOT_CELLS);
    expect(n?.value).toBe("7");
  });
});

describe("step metadata (FR-P25-FLOW-001)", () => {
  it("marks calls, returns, branches, loops and the end without adding steps", () => {
    const r = c(`int twice(int n) {
  int d = n * 2;
  return d;
}
void nothing(void) {}
int main(void) {
  int i = 0;
  nothing();
  while (i < 1) i++;
  if (i) i = twice(i);
  switch (i) { default: break; }
  return 0;
}
`);
    expect(r.steps.map((s) => [s.line, s.kind])).toEqual([
      [7, "call"],
      [8, "statement"],
      [9, "loop"],
      [9, "statement"],
      [9, "loop"],
      [10, "branch"],
      [10, "statement"],
      [2, "call"],
      [3, "return"],
      [11, "branch"],
      [11, "statement"],
      [12, "return"],
      [13, "end"],
    ]);
    expect(r.steps.map((s) => s.event === "end")).toEqual(r.steps.map((s) => s.kind === "end"));
  });

  it("marks every level of a recursion as a call", () => {
    const r = c(
      "int sum(int n) {\n  if (n == 0) return 0;\n  return n + sum(n - 1);\n}\nint main(void) {\n  return sum(2);\n}\n",
    );
    const calls = r.steps.filter((s) => s.kind === "call" && s.function === "sum");
    expect(calls.map((s) => s.depth)).toEqual([2, 3, 4]);
  });

  it("stdoutLength slices stdout to what was printed before each step, Thai and emoji included", () => {
    const r = c(main(`  printf("กบ");\n  printf("🐸!\\n");\n  printf("end");`));
    const shown = (line: number) => r.stdout.slice(0, at(r, line).step.stdoutLength);
    expect([5, 6, 7, 8].map(shown)).toEqual(["", "กบ", "กบ🐸!\n", "กบ🐸!\nend"]);
    expect(r.steps.at(-1)?.stdoutLength).toBe(r.stdout.length);
  });

  it("never counts half of a UTF-8 character printed byte by byte", () => {
    // "ก" is E0 B8 81.
    const r = c(
      main(
        `  printf("a%c", 0xE0);\n  printf("%c", 0xB8);\n  printf("%c", 0x81);\n  printf("%c", 0xE0);`,
      ),
    );
    expect([6, 7, 8, 9].map((line) => at(r, line).step.stdoutLength)).toEqual([1, 1, 2, 2]);
    expect(r.stdout).toBe("aก\uFFFD");
    expect(r.steps.at(-1)?.stdoutLength).toBe(3);
  });
});
