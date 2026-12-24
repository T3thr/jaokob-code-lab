import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyzeCpp, type CompatMode } from "../index.ts";

type Profile = "standard-c" | "arduino-esp32";
function idsOf(source: string, profile: Profile = "standard-c", compat?: CompatMode) {
  const analysis = analyzeCpp(source, profile, compat);
  if (!analysis) throw new Error("does not parse");
  return analysis.symbols.map((symbol) => symbol.id);
}
const main = (body: string) => `int main(void) {\n${body}\n}\n`;
const BASE = ["keywords:int", "keywords:void"];

describe("extractSymbols (FR-P26-CDX-001)", () => {
  it("never credits a word in a comment, a string or a character", () => {
    const source = `// for while printf #define <math.h> && malloc
/* switch (x) { case 1: Serial.begin(1); }
#include <string.h>
#define NOPE 1
*/
${main(`  "if (a && b) return sizeof(int) * strlen(NULL); #include <stdio.h>"; // else
  '*'; '&'; '?'; /* a ? b : c */ "digitalWrite(23, HIGH) /* */ //";`)}`;
    expect(idsOf(source)).toEqual(BASE);
  });

  it("reports each symbol once, in source order, with the line that first uses it", () => {
    const source = `#include <stdio.h>
#define MAX 3
${main('  for (int i = 0; i < MAX; i++)\n    printf("%d", i);\n  printf("x");')}`;
    expect(analyzeCpp(source, "standard-c")?.symbols).toEqual([
      { id: "preprocessor:#include", category: "preprocessor", line: 1 },
      { id: "preprocessor:<stdio.h>", category: "preprocessor", line: 1 },
      { id: "preprocessor:#define", category: "preprocessor", line: 2 },
      { id: "keywords:int", category: "keywords", line: 3 },
      { id: "keywords:void", category: "keywords", line: 3 },
      { id: "keywords:for", category: "keywords", line: 4 },
      { id: "operators:<", category: "operators", line: 4 },
      { id: "operators:++", category: "operators", line: 4 },
      { id: "stdlib:printf", category: "stdlib", line: 5 },
    ]);
  });

  it("tells the two meanings of * and & apart, and a declarator from either", () => {
    const only = (body: string) =>
      idsOf(main(`  int a = 6;\n  int *p = 0;\n${body}`)).filter((id) => /[*&]/.test(id));
    expect(only("  a;")).toEqual([]);
    expect(only("  a * 2;")).toEqual(["operators:*"]);
    expect(only("  *p;")).toEqual(["operators:*p"]);
    expect(only("  p = &a;")).toEqual(["operators:&x"]);
    expect(only("  a & 2;")).toEqual(["operators:&"]);
    expect(only("  a && a;")).toEqual(["operators:&&"]);
  });

  it("reads members, arrows, casts, indexing and the ternary from the tree", () => {
    const ids = idsOf(
      `struct P { int x; };\n${main("  struct P s;\n  struct P *q = &s;\n  int a[2];\n  s.x = 1;\n  q->x ? a[0] : (int)2.5;")}`,
    );
    expect(ids).toEqual(expect.arrayContaining(["operators:.", "operators:->", "operators:?:", "operators:[]", "operators:(type)"]));
    // The arrow is not also a dereference.
    expect(ids).not.toContain("operators:*p");
  });

  it("does not credit what a macro hides, nor a name the program took for itself", () => {
    const hidden = idsOf(`#include <stdlib.h>\n#define BOTH (1 && 2)\n${main("  BOTH;\n  int *p = NULL;")}`);
    expect(hidden).toContain("preprocessor:NULL");
    expect(hidden.filter((id) => id.startsWith("operators:") && id !== "operators:=")).toEqual([]);

    const own = `int abs(int n) { return n; }\n${main("  int (*strlen)(int) = abs;\n  strlen(1);\n  abs(2);")}`;
    expect(idsOf(own).filter((id) => id.startsWith("stdlib:"))).toEqual([]);
    const sketch = "#define HIGH 1\nvoid setup() { digitalWrite(2, HIGH); }\nvoid loop() {}\n";
    expect(idsOf(sketch, "arduino-esp32")).toContain("hardware:digitalWrite");
    expect(idsOf(sketch, "arduino-esp32")).not.toContain("hardware:HIGH");
  });

  it("names ESP32 calls, constants and LCD methods, but never the dot of Serial.print()", () => {
    const ids = idsOf(
      `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C screen(0x27, 16, 2);
void IRAM_ATTR onPress() {}
void setup() {
  Serial.begin(115200);
  pinMode(4, INPUT_PULLUP);
  screen.init();
  attachInterrupt(digitalPinToInterrupt(4), onPress, FALLING);
}
void loop() { if (strlen("a")) delay(5); }
`,
      "arduino-esp32",
    );
    expect(ids.filter((id) => /^(?:hardware|stdlib|operators)/.test(id)).sort()).toEqual(
      [
        "hardware:FALLING",
        "hardware:INPUT_PULLUP",
        "hardware:IRAM_ATTR",
        "hardware:LiquidCrystal_I2C",
        "hardware:Serial.begin",
        "hardware:attachInterrupt",
        "hardware:delay",
        "hardware:digitalPinToInterrupt",
        "hardware:lcd.init",
        "hardware:loop()",
        "hardware:pinMode",
        "hardware:setup()",
        "stdlib:strlen",
      ].sort(),
    );
    // Arduino.h comes with every sketch; nobody here wrote it.
    expect(ids).not.toContain("preprocessor:<Arduino.h>");
  });

  it("knows the NodeMCU labels only in the lab manual's dialect", () => {
    const sketch = "void setup() { pinMode(D4, OUTPUT); analogWrite(D5, analogRead(A0)); }\nvoid loop() {}\n";
    expect(idsOf(sketch, "arduino-esp32", "nu-303203")).toEqual(
      expect.arrayContaining(["hardware:D0-D8", "hardware:A0", "hardware:analogWrite"]),
    );
    expect(idsOf(sketch, "arduino-esp32")).not.toContain("hardware:D0-D8");
  });

  it("reads every lesson's solution, whatever stage it comes from", () => {
    const tracks = new URL("../../../../content/languages/c-cpp/tracks/", import.meta.url).pathname;
    const files = readdirSync(tracks, { recursive: true, encoding: "utf8" }).filter((f) => /solution\.(?:c|ino)$/.test(f));
    expect(files.length).toBeGreaterThanOrEqual(14);
    for (const file of files) {
      const ids = idsOf(readFileSync(tracks + file, "utf8"), file.endsWith(".c") ? "standard-c" : "arduino-esp32");
      expect(ids.length, file).toBeGreaterThan(5);
    }
  });
});
