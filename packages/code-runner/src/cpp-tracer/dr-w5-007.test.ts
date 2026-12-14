// Regression proof for the Wave 5 Codex review findings (DR-W5-007) owned by the Tier A tracer.
import { describe, expect, it } from "vitest";
import { DEFAULT_LIMITS, emptyResult, type RunResult } from "../core/port.ts";
import { Machine } from "./interpreter.ts";
import { lex } from "./lexer.ts";
import { parse } from "./parser.ts";
import { expandMacros, preprocess } from "./preprocessor.ts";
import { runCpp } from "./run.ts";

const c = (sourceCode: string, stdin = "") =>
  runCpp({ executionProfile: "standard-c", sourceCode, stdin });
const errors = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "error");
const warnings = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "warning");
const HEAD = "#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n";
/** Body lines start on line 5 when nothing comes before main. */
const main = (body: string, before = "") =>
  `${HEAD}${before}int main(void) {\n${body}\n  return 0;\n}\n`;

describe("W5-01 pointer qualifiers", () => {
  it("parses * const volatile and * volatile const without looping, and keeps the pointer const", () => {
    const r = c(
      main(
        `  int x = 1, y = 2;\n  int * const volatile p = &x;\n  int * volatile const q = &y;\n  printf("%d %d", *p, *q);`,
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("1 2");
    const write = c(main(`  int x = 1, y = 2;\n  int * const volatile p = &x;\n  p = &y;`));
    expect(errors(write)).toEqual([expect.objectContaining({ code: "read-only", line: 7 })]);
  });
});

describe("W5-02 scanf through invalid pointers", () => {
  it.each([
    ["NULL", `  int *p = NULL;\n  scanf("%d", p);`, "null-dereference", 6],
    ["one past the end", `  char buf[4];\n  scanf("%3s", buf + 4);`, "array-bounds", 6],
    [
      "a freed string",
      `  char *s = malloc(8);\n  free(s);\n  scanf("%7s", s);`,
      "use-after-free",
      7,
    ],
    [
      "a freed int",
      `  int *n = malloc(sizeof *n);\n  free(n);\n  scanf("%d", n);`,
      "use-after-free",
      7,
    ],
  ])("reports %s as a diagnostic, never a JS TypeError", (_, body, code, line) => {
    expect(errors(c(main(body), "42 hi\n"))).toEqual([expect.objectContaining({ code, line })]);
  });
});

describe("W5-03 + W5-12 calls resolve lexically", () => {
  it("a parameter named getch in another function does not unlock getch() in strict C", () => {
    const r = c(
      `#include <stdio.h>\nvoid f(int getch) {}\nint main(void) {\n  getch();\n  return 0;\n}\n`,
    );
    expect(errors(r)).toEqual([
      expect.objectContaining({
        code: "implicit-declaration",
        line: 4,
        message: expect.stringContaining("getchar()"),
      }),
    ]);
  });

  it("a function pointer local to one function is not callable from another", () => {
    const r = c(
      `#include <stdio.h>\nvoid hi(void) {}\nvoid f(void) {\n  void (*cb)(void) = hi;\n  cb();\n}\nint main(void) {\n  cb();\n  return 0;\n}\n`,
    );
    expect(errors(r)).toEqual([expect.objectContaining({ code: "implicit-declaration", line: 8 })]);
  });

  it("checks s.cb() against the struct field's type", () => {
    const ok = c(
      main(
        `  struct Btn b = {3, twice};\n  printf("%d", b.cb(b.value));`,
        "struct Btn { int value; int (*cb)(int); };\nint twice(int v) { return 2 * v; }\n",
      ),
    );
    expect(ok.diagnostics).toEqual([]);
    expect(ok.stdout).toBe("6");
    const bad = c(
      main(
        `  struct Btn b = {3, 0};\n  b.value();`,
        "struct Btn { int value; int (*cb)(int); };\n",
      ),
    );
    expect(errors(bad)).toEqual([expect.objectContaining({ code: "not-function", line: 7 })]);
  });

  it("a local variable shadows a builtin of the same name", () => {
    expect(errors(c(main(`  int printf = 1;\n  printf("x");`)))).toEqual([
      expect.objectContaining({ code: "not-function", line: 6 }),
    ]);
  });

  it("the interpreter itself refuses getch() outside NU Compat on standard-c", () => {
    const diagnostics: RunResult["diagnostics"] = [];
    const pre = preprocess(
      "int main(void) {\n  getch();\n  return 0;\n}\n",
      "standard-c",
      diagnostics,
    );
    const program = parse(
      expandMacros(lex(pre.text, diagnostics), pre.macros, diagnostics),
      diagnostics,
      false,
    );
    if (!program) throw new Error("parse failed");
    const request = { executionProfile: "standard-c" as const, sourceCode: "" };
    const r = new Machine(
      program,
      { profile: "standard-c", stdin: "x", hardware: {}, ...DEFAULT_LIMITS, nuCompat: false },
      emptyResult(request),
    ).run();
    expect(errors(r)).toEqual([expect.objectContaining({ code: "implicit-declaration", line: 2 })]);
    expect(r.stdinRemaining).toBe("x");
  });
});

describe("W5-04 freed heap blocks", () => {
  it("labels blocks with a counter that never reuses a freed block's name, and still reports double free", () => {
    const r = c(
      main(
        `  int *a = malloc(sizeof *a);\n  free(a);\n  int *b = malloc(sizeof *b);\n  *b = 1;\n  free(b);\n  free(a);`,
      ),
    );
    const labels = r.memorySnapshots
      .flatMap((s) => s.callStack[0]?.locals ?? [])
      .map((v) => v.value);
    expect(labels).toContain("&heap#1[0]");
    expect(labels).toContain("&heap#2[0]");
    expect(errors(r)).toEqual([
      expect.objectContaining({
        code: "double-free",
        line: 10,
        message: expect.stringContaining("line 5"),
      }),
    ]);
  });

  it("only blocks still allocated count as leaks", () => {
    const r = c(
      main(
        `  for (int i = 0; i < 50; i++) free(malloc(1000));\n  char *kept = malloc(3);\n  kept[0] = 0;`,
      ),
    );
    expect(warnings(r)).toEqual([
      expect.objectContaining({
        code: "memory-leak",
        line: 6,
        message: expect.stringContaining("3 bytes"),
      }),
    ]);
  });
});

describe("W5-06 strncpy with a huge count", () => {
  it("reports buffer-overflow before padding (size_t)-1 bytes", () => {
    const r = c(main(`  char dst[8];\n  strncpy(dst, "ok", (size_t)-1);`));
    expect(errors(r)).toEqual([expect.objectContaining({ code: "buffer-overflow", line: 6 })]);
  });
});

describe("W5-10 checked string reads", () => {
  it("printf %s on a dangling array and on an unterminated one is reported", () => {
    const dangling = c(
      main(
        `  printf("%s", name());`,
        'char *name(void) {\n  char local[4] = "abc";\n  return local;\n}\n',
      ),
    );
    expect(errors(dangling)).toEqual([
      expect.objectContaining({ code: "dangling-pointer", line: 9 }),
    ]);
    const open = c(main(`  char raw[3] = {'a', 'b', 'c'};\n  printf("%s", raw);`));
    expect(errors(open)).toEqual([expect.objectContaining({ code: "missing-nul", line: 6 })]);
  });

  it("%.Ns reads at most N bytes, so the array needs no '\\0' within them", () => {
    const r = c(main(`  char raw[3] = {'a', 'b', 'c'};\n  printf("[%.2s][%.*s]", raw, 3, raw);`));
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("[ab][abc]");
  });

  it("a freed format string, Serial.print and lcd.print on freed text are reported", () => {
    const format = c(
      main(`  char *f = malloc(4);\n  strcpy(f, "%d");\n  free(f);\n  printf(f, 1);`),
    );
    expect(errors(format)).toEqual([expect.objectContaining({ code: "use-after-free", line: 8 })]);
    const sketch = (body: string) =>
      runCpp({
        executionProfile: "arduino-esp32",
        sourceCode: `#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup() {\n  Serial.begin(115200);\n  lcd.init();\n  char *t = (char *)malloc(4);\n  strcpy(t, "hi");\n  free(t);\n${body}\n}\nvoid loop() {}\n`,
        hardwareInputs: { maxLoopIterations: 1 },
      });
    expect(errors(sketch("  Serial.println(t);"))).toEqual([
      expect.objectContaining({ code: "use-after-free", line: 9 }),
    ]);
    expect(errors(sketch("  lcd.print(t);"))).toEqual([
      expect.objectContaining({ code: "use-after-free", line: 9 }),
    ]);
  });
});

describe("W5-11 bytes written before a heap block is typed", () => {
  it("keeps memset and memcpy bytes when void * becomes int *", () => {
    const r = c(
      main(
        `  void *raw = malloc(2 * sizeof(int));\n  memset(raw, 0, 2 * sizeof(int));\n  int *a = raw;\n  unsigned char one[4] = {1, 0, 0, 0};\n  void *m = malloc(4);\n  memcpy(m, one, 4);\n  int *v = m;\n  printf("%d %d %d", a[0], a[1], *v);\n  free(raw);\n  free(m);`,
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("0 0 1");
  });
});

describe("W5-13 enum scope and type-only declarations", () => {
  it("a local variable shadows an outer enumerator", () => {
    const r = c(main(`  int A = 2;\n  printf("%d", A);`, "enum { A = 7 };\n"));
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("2");
  });

  it("accepts enum and struct declarations with no declarator inside a block, scoped to it", () => {
    const r = c(
      main(
        `  {\n    enum { X = 3 };\n    struct S { int x; };\n    struct S s = {X};\n    printf("%d", s.x);\n  }`,
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("3");
    expect(errors(c(main(`  {\n    enum { X = 3 };\n  }\n  printf("%d", X);`)))).toEqual([
      expect.objectContaining({ code: "undeclared", line: 8 }),
    ]);
  });
});

describe("W5-14 one past a single object (C11 6.5.6p7)", () => {
  it("forms &x + 1 and subtracts it, but never dereferences it", () => {
    const r = c(
      main(
        `  int x = 5;\n  int *p = &x;\n  int *end = p + 1;\n  printf("%d %d", (int)(end - p), *(end - 1));`,
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("1 5");
    expect(errors(c(main(`  int x = 5;\n  int *end = &x + 1;\n  printf("%d", *end);`)))).toEqual([
      expect.objectContaining({ code: "array-bounds", line: 7 }),
    ]);
    expect(errors(c(main(`  int x = 5;\n  int *p = &x + 2;`)))).toEqual([
      expect.objectContaining({ code: "pointer-bounds", line: 6 }),
    ]);
  });
});

describe("DR-W5-007 ruling: ISR signature", () => {
  it("rejects an interrupt handler that is not void(void)", () => {
    const r = runCpp({
      executionProfile: "arduino-esp32",
      sourceCode:
        "int onPress(int pin) {\n  return pin;\n}\nvoid setup() {\n  attachInterrupt(digitalPinToInterrupt(4), onPress, FALLING);\n}\nvoid loop() {}\n",
      hardwareInputs: { maxLoopIterations: 1 },
    });
    expect(errors(r)).toEqual([
      expect.objectContaining({
        code: "interrupt-handler",
        line: 5,
        message: expect.stringContaining("void onPress(void)"),
      }),
    ]);
  });
});
