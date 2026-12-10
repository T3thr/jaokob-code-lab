// Regression proof for the Wave 2 Codex review (session 01a25e3e), one block per finding number.
import { describe, expect, it } from "vitest";
import type { HardwareInputs, RunResult } from "../core/port.ts";
import { MAX_STDOUT_BYTES } from "./interpreter.ts";
import { MAX_NESTING } from "./parser.ts";
import { runCpp } from "./run.ts";
import { MAX_FIELD } from "./stdio.ts";

const c = (sourceCode: string, stdin = "") =>
  runCpp({ executionProfile: "standard-c", sourceCode, stdin });
const sketch = (sourceCode: string, hardwareInputs: HardwareInputs = { maxLoopIterations: 1 }) =>
  runCpp({ executionProfile: "arduino-esp32", sourceCode, hardwareInputs });
const main = (body: string) => `#include <stdio.h>\nint main(void) {\n${body}\n  return 0;\n}\n`;
const codes = (r: RunResult, severity: "error" | "warning") =>
  r.diagnostics.filter((d) => d.severity === severity).map((d) => `${d.code}@${d.line}`);

describe("#1 restricted ESP32 pins are checked before any state changes", () => {
  it("keeps input-only GPIO 34–39 a plain INPUT: no output drive, no pull-up HIGH", () => {
    const r = sketch(`void setup() {
  Serial.begin(115200);
  pinMode(34, OUTPUT);
  digitalWrite(34, HIGH);
  pinMode(35, INPUT_PULLUP);
}
void loop() { Serial.println(digitalRead(35)); }`);
    expect(codes(r, "warning")).toEqual(
      expect.arrayContaining(["input-only-pin@3", "input-only-pin@4", "input-only-pin@5"]),
    );
    expect(r.pinTelemetry).toEqual([
      { pin: 34, mode: "INPUT", level: "LOW", state: "LOW" },
      { pin: 35, mode: "INPUT", level: "LOW", state: "LOW" },
    ]);
    expect(r.stdout).toBe("0\r\n");
    // The requested commands stay in the trace so @cp/circuit-sim can raise its own alerts.
    expect(r.pinCommands.map((p) => p.op === "pinMode" && p.mode)).toEqual([
      "OUTPUT",
      false,
      "INPUT_PULLUP",
    ]);
  });

  it("never latches or drives SPI flash GPIO 6–11", () => {
    const r = sketch(`void setup() {
  pinMode(6, OUTPUT);
  digitalWrite(6, HIGH);
  digitalRead(11);
}
void loop() {}`);
    expect(codes(r, "warning")).toEqual(["spi-flash-pin@2", "spi-flash-pin@3", "spi-flash-pin@4"]);
    expect(r.pinTelemetry).toEqual([]);
  });
});

describe("#5 preprocessor and nesting limits end in located diagnostics, never a RangeError", () => {
  const nestedMacros = (levels: number, fanOut: string) =>
    [
      "#define M0 x",
      ...Array.from(
        { length: levels },
        (_, i) => `#define M${i + 1} ${fanOut.replaceAll("P", `M${i}`)}`,
      ),
    ].join("\n");

  it("stops an exponential macro expansion at the use site", () => {
    const r = c(`${nestedMacros(20, "P P")}\nint main(void) {\n  M20;\n  return 0;\n}\n`);
    expect(codes(r, "error")).toEqual(["macro-expansion@23"]);
  });

  it("stops a macro chain deeper than 64 levels", () => {
    const r = c(`${nestedMacros(100, "P")}\nint main(void) {\n  int x = M100;\n  return 0;\n}\n`);
    expect(codes(r, "error")).toEqual(["macro-expansion@103"]);
  });

  it.each([
    ["deep parentheses", `  int x = ${"(".repeat(5000)}1${")".repeat(5000)};`],
    ["a long flat addition chain", `  int x = 1${" + 1".repeat(20000)};`],
    ["a long unary chain", `  int x = ${"- ".repeat(5000)}1;`],
    ["deeply nested blocks", `  ${"{".repeat(3000)}${"}".repeat(3000)}`],
    ["a long assignment chain", `  int a; ${"a = ".repeat(5000)}1;`],
  ])("reports %s on its line", (_, body) => {
    const r = c(main(body));
    expect(codes(r, "error")).toEqual(["nesting-limit@3"]);
  });

  it("still runs code just inside the limit", () => {
    const r = c(main(`  int x = 0${" + 1".repeat(MAX_NESTING - 20)};\n  printf("%d\\n", x);`));
    expect(r.stdout).toBe(`${MAX_NESTING - 20}\n`);
  });

  it("survives deep recursion over deep expressions without throwing", () => {
    const deep = `n${" + 0".repeat(400)}`;
    const r = c(
      `#include <stdio.h>\nint down(int n) {\n  if (n == 0) return 0;\n  return down(${deep} - 1) + 1;\n}\nint main(void) {\n  printf("%d\\n", down(250));\n  return 0;\n}\n`,
    );
    expect(r.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    expect(r.stdout).toBe("250\n");
  });
});

describe("#7 printf is bounded and prints exact binary64 values", () => {
  it("clamps huge widths and precisions with a warning", () => {
    const r = c(main(`  printf("%1000000d|%.5000d\\n", 7, 7);`));
    expect(codes(r, "warning")).toEqual(["printf-clamped@3"]);
    expect(r.stdout).toBe(`${"7".padStart(MAX_FIELD, " ")}|${"7".padStart(MAX_FIELD, "0")}\n`);
  });

  it("matches glibc on ties, 1e21 and long precisions", () => {
    const r = c(
      main(
        `  printf("[%.2f][%f][%.1f][%.20f]\\n", 0.005, 1e21, -0.05, 0.1);\n  printf("[%.101f]\\n", 0.1);`,
      ),
    );
    expect(r.stdout).toBe(
      "[0.01][1000000000000000000000.000000][-0.1][0.10000000000000000555]\n" +
        "[0.10000000000000000555111512312578270211815834045410156250000000000000000000000000000000000000000000000]\n",
    );
  });

  it("treats a negative * width as '-' and a negative * precision as omitted", () => {
    expect(c(main(`  printf("[%*d][%.*f]\\n", -5, 42, -1, 2.5);`)).stdout).toBe(
      "[42   ][2.500000]\n",
    );
  });

  it("caps total stdout and warns once", () => {
    const r = c(main(`  for (int i = 0; i < 2000; i++) printf("%1000d\\n", i);`));
    expect(r.stdout.length).toBe(MAX_STDOUT_BYTES);
    expect(codes(r, "warning")).toEqual(["stdout-truncated@3"]);
  });

  it("clamps Serial.print decimal places", () => {
    const r = sketch(
      `void setup() {\n  Serial.begin(9600);\n  Serial.println(1.5, 100000);\n}\nvoid loop() {}`,
    );
    expect(codes(r, "warning")).toEqual(["print-clamped@3"]);
    expect(r.stdout.length).toBe(2 + MAX_FIELD + 2);
  });
});

describe("#9 preprocessor comments, point-of-use macros and octal literals", () => {
  it("ignores a #define inside a block comment", () => {
    const r = c(
      `#include <stdio.h>\n#define LIMIT 3\n/*\n#define LIMIT 99\n*/\nint main(void) {\n  printf("%d\\n", LIMIT);\n  return 0;\n}\n`,
    );
    expect(r.stdout).toBe("3\n");
    expect(r.diagnostics).toEqual([]);
  });

  it("keeps a block comment that starts after a #define", () => {
    const r = c(
      `#include <stdio.h>\n#define N 4 /* four,\n   still a comment */\nint main(void) {\n  printf("%d\\n", N);\n  return 0;\n}\n`,
    );
    expect(r.stdout).toBe("4\n");
    expect(r.diagnostics).toEqual([]);
  });

  it("uses the definition in force on each line", () => {
    const r = c(
      `#include <stdio.h>\n#define N 1\nint a = N;\n#define N 2\nint main(void) {\n  printf("%d %d\\n", a, N);\n  return 0;\n}\n`,
    );
    expect(r.stdout).toBe("1 2\n");
    expect(codes(r, "warning")).toEqual(["macro-redefined@4"]);
  });

  it("rejects 8 and 9 in an octal literal", () => {
    expect(codes(c(main("  int x = 09;")), "error")).toEqual(["syntax@3"]);
    expect(c(main('  printf("%d\\n", 010);')).stdout).toBe("8\n");
  });
});

describe("#10 printf return value and the ternary common type", () => {
  it("returns the UTF-8 byte count", () => {
    expect(c(main('  int n = printf("สวัสดี\\n");\n  printf("%d\\n", n);')).stdout).toBe(
      "สวัสดี\n19\n",
    );
  });

  it("converts the chosen arm to the common type", () => {
    const r = c(main('  printf("%f %u\\n", 1 ? 1 : 2.0, sizeof(1 ? 1 : 2.0));'));
    expect(r.stdout).toBe("1.000000 8\n");
    expect(r.diagnostics).toEqual([]);
  });
});

describe("#11 INT_MIN % -1 and scanf into const", () => {
  it("flags INT_MIN % -1 as signed overflow", () => {
    const r = c(main("  int m = -2147483647 - 1;\n  int r = m % -1;"));
    expect(codes(r, "warning")).toEqual(["signed-overflow@4"]);
  });

  it("refuses to let scanf write a const object", () => {
    const r = c(main('  const int limit = 5;\n  scanf("%d", &limit);'), "9\n");
    expect(codes(r, "error")).toEqual(["read-only@4"]);
  });
});
