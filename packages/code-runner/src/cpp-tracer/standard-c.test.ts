import { describe, expect, it } from "vitest";
import type { RunResult } from "../core/port.ts";
import { runCpp } from "./run.ts";

const c = (sourceCode: string, stdin = "") =>
  runCpp({ executionProfile: "standard-c", sourceCode, stdin });
const errors = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "error");
const warnings = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "warning");
const main = (body: string) =>
  `#include <stdio.h>\n#include <stdint.h>\n#include <stdbool.h>\nint main(void) {\n${body}\n  return 0;\n}\n`;

describe("printf", () => {
  it("formats %d %u %ld %f %.Nf %c %s %x %% with \\n and \\t", () => {
    const r = c(
      main(`  char name[] = "ESP32";
  printf("%d|%u|%ld|%f|%.2f|%c|%s|%x|%X|%%\\n", -7, 4294967295u, 123456L, 3.5, 2.345, 'A', name, 255, 255);
  printf("[%5d][%-5d][%05d][%.3d][%+d]\\t[%8.3f][%-6s]\\n", 42, 42, 42, 7, 3, 3.14159, "ok");`),
    );
    expect(errors(r)).toEqual([]);
    expect(r.stdout).toBe(
      "-7|4294967295|123456|3.500000|2.35|A|ESP32|ff|FF|%\n[   42][42   ][00042][007][+3]\t[   3.142][ok    ]\n",
    );
  });

  it("rounds %.Nf ties to even on the exact binary value like glibc", () => {
    const r = c(main(`  printf("%.0f %.0f %.2f %.2f %.1f\\n", 0.5, 2.5, 0.125, 1.005, -0.04);`));
    expect(r.stdout).toBe("0 2 0.12 1.00 -0.0\n");
  });

  it("reports passing a double to %d as undefined behavior on the right line", () => {
    const r = c(main(`  float ratio = 0.5f;\n  printf("%d\\n", ratio);`));
    expect(warnings(r)).toEqual([
      expect.objectContaining({
        code: "printf-format-mismatch",
        line: 6,
        message: expect.stringContaining("'double'"),
      }),
    ]);
    // The callee reads the low word of the double's bits, not a converted value.
    expect(r.stdout).toBe("0\n");
  });

  it("reports passing an int to %f", () => {
    const r = c(main(`  int whole = 3;\n  printf("%f\\n", whole);`));
    expect(warnings(r)[0]).toMatchObject({ code: "printf-format-mismatch", line: 6 });
    expect(r.stdout).toBe("0.000000\n");
  });
});

describe("scanf and the stdin queue", () => {
  const trap = (format: string) =>
    c(
      main(`  int age;
  char answer;
  printf("Age: ");
  scanf("%d", &age);
  printf("Continue? ");
  scanf("${format}", &answer);
  printf("age=%d answer=%d\\n", age, answer);`),
      "20\ny\n",
    );

  it("leaves the '\\n' after a number in stdin, so %c reads it instead of the letter", () => {
    const r = trap("%c");
    expect(r.stdout).toBe("Age: Continue? age=20 answer=10\n");
    expect(r.stdinRemaining).toBe("y\n");
    expect(r.stdinBufferSnapshots.map(({ before, after }) => [before, after])).toEqual([
      ["20\ny\n", "\ny\n"],
      ["\ny\n", "y\n"],
    ]);
  });

  it('skips that whitespace with " %c" exactly like ISO C', () => {
    const r = trap(" %c");
    expect(r.stdout).toBe("Age: Continue? age=20 answer=121\n");
    expect(r.stdinRemaining).toBe("\n");
    expect(r.stdinBufferSnapshots.at(-1)).toMatchObject({
      call: "scanf",
      line: 10,
      before: "\ny\n",
      after: "\n",
    });
  });

  it("reads %f, %lf and %s, returns the count, and EOF (-1) on empty input", () => {
    const r = c(
      main(`  float f; double d; char word[8];
  int n = scanf("%f %lf %7s", &f, &d, word);
  printf("%d %.2f %.3f %s\\n", n, f, d, word);
  int more = scanf("%d", &n);
  printf("%d\\n", more);`),
      "1.25 2.5 hello",
    );
    expect(errors(r)).toEqual([]);
    expect(r.stdout).toBe("3 1.25 2.500 hello\n-1\n");
  });

  it("stops at a matching failure and keeps the unread input", () => {
    const r = c(
      main(
        `  int a = 0, b = 0;\n  int n = scanf("%d %d", &a, &b);\n  printf("%d %d %d\\n", n, a, b);`,
      ),
      "7 x9",
    );
    expect(r.stdout).toBe("1 7 0\n");
    expect(r.stdinRemaining).toBe("x9");
  });

  it("reinterprets the bytes when %f writes into a double (the classic %lf bug)", () => {
    const r = c(
      main(`  double price;\n  scanf("%f", &price);\n  printf("%.2f\\n", price);`),
      "9.99",
    );
    expect(warnings(r)[0]).toMatchObject({ code: "scanf-format-mismatch", line: 6 });
    expect(r.stdout).toBe("0.00\n");
  });

  it("rejects a missing & before the program reads input", () => {
    const r = c(main(`  int age;\n  scanf("%d", age);`), "20\n");
    expect(errors(r)).toEqual([
      expect.objectContaining({
        code: "scanf-missing-address",
        line: 6,
        message: expect.stringContaining("&age"),
      }),
    ]);
    expect(r.stdinRemaining).toBe("20\n");
  });

  it("stops a %s that overflows its buffer", () => {
    const r = c(main(`  char name[4];\n  scanf("%s", name);`), "Somchai\n");
    expect(errors(r)[0]).toMatchObject({ code: "buffer-overflow", line: 6 });
  });

  it("drains a line with getchar()", () => {
    const r = c(
      main(
        `  int n; char ch;\n  scanf("%d", &n);\n  while (getchar() != '\\n') {}\n  scanf("%c", &ch);\n  printf("%c\\n", ch);`,
      ),
      "5   \nQ",
    );
    expect(r.stdout).toBe("Q\n");
  });
});

describe("preprocessor", () => {
  it("substitutes #define constants and keeps source line numbers", () => {
    const r = c(`#include <stdio.h>
#define SIZE 3
#define GREETING "hi"

int main(void) {
  int scores[SIZE] = {10, 20, 30};
  printf("%s %d %d\\n", GREETING, SIZE, scores[SIZE - 1]);
  return 0
}
`);
    expect(errors(r)).toEqual([
      expect.objectContaining({ code: "syntax", line: 8, message: "expected ';' before '}'" }),
    ]);
    const fixed = c(`#include <stdio.h>
#define SIZE 3
#define GREETING "hi"
int main(void) {
  int scores[SIZE] = {10, 20, 30};
  printf("%s %d %d\\n", GREETING, SIZE, scores[SIZE - 1]);
  return 0;
}
`);
    expect(fixed.stdout).toBe("hi 3 30\n");
    expect(fixed.steps.map((s) => s.line)).toEqual([5, 6, 7, 8]);
  });

  it("rejects headers the tracer cannot provide", () => {
    const r = c(`#include <time.h>\nint main(void) { return 0; }`);
    expect(errors(r)).toEqual([expect.objectContaining({ code: "unsupported-header", line: 1 })]);
  });

  it("requires <stdio.h> for printf", () => {
    const r = c(`int main(void) {\n  printf("x");\n  return 0;\n}`);
    expect(errors(r)).toEqual([
      expect.objectContaining({
        code: "implicit-declaration",
        line: 2,
        message: expect.stringContaining("#include <stdio.h>"),
      }),
    ]);
  });
});

describe("characters, integers and types", () => {
  it("prints the A–Z ASCII table from a char loop", () => {
    const r = c(
      main(
        `  for (char ch = 'A'; ch <= 'Z'; ch++) {\n    printf("%c=%d ", ch, ch);\n  }\n  printf("\\n%d %d %d\\n", 'A' == 65, '0', 'a' - 'A');`,
      ),
    );
    const expected = Array.from(
      { length: 26 },
      (_, i) => `${String.fromCharCode(65 + i)}=${65 + i} `,
    ).join("");
    expect(r.stdout).toBe(`${expected}\n1 48 32\n`);
  });

  it("lays out struct_message as 44 bytes on Xtensa, not the 41-byte field sum", () => {
    const r = c(`#include <stdio.h>
#include <stdbool.h>
typedef struct struct_message {
  char a[32];
  int b;
  float c;
  bool d;
} struct_message;
struct_message myData;
int main(void) {
  printf("%u %u %u %u %u\\n", sizeof(struct_message), sizeof(myData.a), sizeof(int), sizeof(float), sizeof(bool));
  return 0;
}
`);
    expect(r.stdout).toBe("44 32 4 4 1\n");
    const myData = r.memorySnapshots.at(-1)?.globals.find((g) => g.name === "myData");
    expect(myData).toMatchObject({ type: "struct_message", size: 44 });
    expect(myData?.children?.map((f) => [f.name, f.offset, f.size])).toEqual([
      ["a", 0, 32],
      ["b", 32, 4],
      ["c", 36, 4],
      ["d", 40, 1],
    ]);
  });

  it("uses the ILP32 sizes of every supported type", () => {
    const r = c(
      main(`  printf("%u %u %u %u %u %u %u %u %u %u\\n", sizeof(char), sizeof(uint8_t), sizeof(uint16_t), sizeof(int), sizeof(uint32_t), sizeof(long), sizeof(unsigned long), sizeof(float), sizeof(double), sizeof(bool));
  int arr[5];
  printf("%u %u\\n", sizeof(arr), sizeof arr / sizeof arr[0]);`),
    );
    expect(r.stdout).toBe("1 1 2 4 4 4 4 4 8 1\n20 5\n");
  });

  it("flags signed overflow as UB but wraps unsigned arithmetic silently", () => {
    const r = c(
      main(`  int big = 2147483647;
  big = big + 1;
  unsigned int u = 0;
  u = u - 1;
  uint8_t level = 255;
  level++;
  printf("%d %u %d\\n", big, u, level);`),
    );
    expect(warnings(r)).toEqual([expect.objectContaining({ code: "signed-overflow", line: 6 })]);
    expect(r.stdout).toBe("-2147483648 4294967295 0\n");
  });

  it("does integer division, %, casts and bitwise operators like C", () => {
    const r = c(
      main(`  int a = 7, b = 2;
  printf("%d %d %d %.1f\\n", a / b, -a / b, -a % b, (float)a / b);
  printf("%d %d %d %d %d %d\\n", a & b, a | b, a ^ b, ~a, a << 3, -16 >> 2);
  printf("%d %d %d\\n", a > b ? a : b, !a, -1 < 1u);
  long t = (long)(3000000000u - 1000u);
  printf("%ld\\n", t);`),
    );
    expect(r.stdout).toBe("3 -3 -1 3.5\n2 7 5 -8 56 -4\n7 0 0\n-1294968296\n");
  });

  it("falls through switch cases until a break", () => {
    const r = c(
      main(`  for (int grade = 1; grade <= 4; grade++) {
    switch (grade) {
      case 1: printf("one ");
      case 2: printf("two "); break;
      case 3: printf("three ");
      default: printf("other ");
    }
  }`),
    );
    expect(r.stdout).toBe("one two two three other other ");
  });

  it("runs while, do-while, continue and break", () => {
    const r = c(
      main(`  int i = 0, sum = 0;
  while (1) {
    i++;
    if (i % 2 == 0) continue;
    if (i > 7) break;
    sum += i;
  }
  int n = 0;
  do { n++; } while (n < 0);
  printf("%d %d\\n", sum, n);`),
    );
    expect(r.stdout).toBe("16 1\n");
  });

  it("rejects writes to a const and reads past the array end", () => {
    expect(errors(c(main(`  const int LIMIT = 5;\n  LIMIT = 6;`)))[0]).toMatchObject({
      code: "read-only",
      line: 6,
    });
    expect(
      errors(c(main(`  int a[3] = {1, 2, 3};\n  int i = 3;\n  printf("%d", a[i]);`)))[0],
    ).toMatchObject({ code: "array-bounds", line: 7 });
  });
});

describe("functions and the call stack (ATM)", () => {
  const atm = `#include <stdio.h>

float deposit(float balance, float amount);
float withdraw(float balance, float amount);
void checkBalance(float balance);

int main(void) {
  float balance = 1000.0f;
  float amount;
  int choice;
  do {
    printf("Menu: ");
    scanf("%d", &choice);
    switch (choice) {
      case 1:
        scanf("%f", &amount);
        balance = deposit(balance, amount);
        break;
      case 2:
        scanf("%f", &amount);
        balance = withdraw(balance, amount);
        break;
      case 3:
        checkBalance(balance);
        break;
      case 4:
        printf("Bye\\n");
        break;
      default:
        printf("Invalid\\n");
    }
  } while (choice != 4);
  return 0;
}

float deposit(float balance, float amount) {
  return balance + amount;
}

float withdraw(float balance, float amount) {
  if (amount > balance) {
    printf("Insufficient funds\\n");
    return balance;
  }
  return balance - amount;
}

void checkBalance(float balance) {
  printf("Balance: %.2f\\n", balance);
}
`;

  it("runs the do-while menu with modular deposit/withdraw/checkBalance", () => {
    const r = c(atm, "1\n500\n2\n2000\n2\n300\n3\n9\n4\n");
    expect(errors(r)).toEqual([]);
    expect(r.stdout).toBe(
      "Menu: Menu: Insufficient funds\nMenu: Menu: Balance: 1200.00\nMenu: Invalid\nMenu: Bye\n",
    );
    expect(r.stdinRemaining).toBe("\n");
  });

  it("pushes a frame with copied parameters and pops it on return", () => {
    const r = c(atm, "1\n500\n4\n");
    const inDeposit = r.steps.findIndex((s) => s.function === "deposit");
    const stack = r.memorySnapshots[inDeposit]?.callStack ?? [];
    expect(stack.map((f) => f.function)).toEqual(["main", "deposit"]);
    expect(stack[1]?.locals.map((v) => [v.name, v.value])).toEqual([
      ["balance", "1000"],
      ["amount", "500"],
    ]);
    expect(r.steps[inDeposit]?.depth).toBe(2);
    const back = r.steps.findIndex((s, i) => i > inDeposit && s.function === "main");
    expect(r.memorySnapshots[back]?.callStack.map((f) => f.function)).toEqual(["main"]);
    expect(
      r.memorySnapshots[back]?.callStack[0]?.locals.find((v) => v.name === "balance")?.value,
    ).toBe("1500");
  });

  it("requires a prototype before a call in plain C", () => {
    const r = c(
      `#include <stdio.h>\nint main(void) {\n  greet();\n  return 0;\n}\nvoid greet(void) { printf("hi"); }\n`,
    );
    expect(errors(r)).toEqual([expect.objectContaining({ code: "implicit-declaration", line: 3 })]);
  });
});

describe("memory snapshots", () => {
  it("shows uninitialized locals as ? and little-endian bytes once written", () => {
    const r = c(main(`  int x;\n  x = 258;\n  char letter = 'A';`));
    const atAssign = r.memorySnapshots[1]?.callStack[0]?.locals[0];
    expect(atAssign).toMatchObject({ name: "x", type: "int", size: 4, value: "?", bytes: null });
    // The final "end" snapshot comes after main returns, so read the one at `return 0;`.
    expect(r.memorySnapshots.at(-1)?.callStack).toEqual([]);
    const end = r.memorySnapshots.at(-2)?.callStack[0]?.locals ?? [];
    expect(end[0]).toMatchObject({ value: "258", bytes: [2, 1, 0, 0] });
    expect(end[1]).toMatchObject({ value: "65 'A'", bytes: [65] });
  });
});

describe("diagnostics", () => {
  it.each([
    ["missing semicolon", main(`  int x = 5\n  x++;`), "syntax", 5],
    ["undeclared variable", main(`  total = 1;`), "undeclared", 5],
    ["unknown type", main(`  String name;`), "syntax", 5],
    ["stray character", main(`  int x = 5 @ 3;`), "syntax", 5],
    ["unterminated string", main(`  printf("oops);`), "syntax", 5],
    ["goto (deferred to Phase 3+, DR-W5-005)", main(`  goto done;\n  done: ;`), "unsupported", 5],
    ["missing main", `#include <stdio.h>\nvoid helper(void) {}\n`, "missing-entry", 1],
    ["wrong profile", main(`  pinMode(23, 1);`), "wrong-profile", 5],
    [
      "too few arguments",
      `int add(int a, int b) { return a + b; }\nint main(void) {\n  return add(1);\n}`,
      "argument-count",
      3,
    ],
  ])("reports %s with its line", (_, source, code, line) => {
    expect(errors(c(source))[0]).toMatchObject({ code, line });
  });

  it("stops an infinite loop at maxSteps", () => {
    const r = runCpp({
      executionProfile: "standard-c",
      sourceCode: "int main(void) {\n  while (1) {}\n}",
      hardwareInputs: { maxSteps: 250 },
    });
    expect(r.terminatedByGuard).toBe("maxSteps");
    expect(r.steps).toHaveLength(250);
    expect(errors(r)).toEqual([expect.objectContaining({ code: "max-steps", line: 2 })]);
  });

  it("is deterministic across runs", () => {
    const source = main(
      `  int a = 3;\n  for (int i = 0; i < 4; i++) a = a * 2 + i;\n  printf("%d\\n", a);`,
    );
    expect(c(source)).toEqual(c(source));
  });
});
