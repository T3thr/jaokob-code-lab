import { describe, expect, it } from "vitest";
import type { RunResult } from "../core/port.ts";
import { runCpp } from "./run.ts";

const c = (sourceCode: string, stdin = "", hardwareInputs?: { maxSteps?: number }) =>
  runCpp({ executionProfile: "standard-c", sourceCode, stdin, hardwareInputs });
const esp = (sourceCode: string, hardwareInputs?: { analogLevels?: Record<number, number>; maxLoopIterations?: number; pinEvents?: { atMs: number; pin: number; level: "HIGH" | "LOW" }[] }) =>
  runCpp({ executionProfile: "arduino-esp32", sourceCode, hardwareInputs });
const errors = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "error");
const warnings = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "warning");
const main = (body: string, extra = "") =>
  `#include <stdio.h>\n#include <stdint.h>\n#include <stdlib.h>\n#include <string.h>\n${extra}\nint main(void) {\n${body}\n  return 0;\n}\n`;

describe("ISO C11 snprintf() (standard-c & arduino-esp32)", () => {
  it("handles exact fit, truncation return length, size == 0 with NULL, and format specifiers", () => {
    const r = c(
      main(`  char buf[8];
  int exact = snprintf(buf, sizeof(buf), "%s!", "abcdef");
  printf("%d:%s\\n", exact, buf);
  int trunc = snprintf(buf, sizeof(buf), "%d-%u-%x-%X-%.2f-%s-%%", -5, 42u, 26, 26, 3.1415, "long");
  printf("%d:%s\\n", trunc, buf);
  int probe = snprintf(NULL, 0, "hello %s %d", "world", 123);
  printf("probe=%d\\n", probe);`),
    );
    expect(errors(r)).toEqual([]);
    expect(warnings(r)).toEqual([]);
    const expectedFull = "-5-42-1a-1A-3.14-long-%";
    expect(r.stdout).toBe(`7:abcdef!\n${expectedFull.length}:${expectedFull.slice(0, 7)}\nprobe=15\n`);
  });

  it("warns when size exceeds buffer room and aborts cleanly on actual OOB write", () => {
    const warnOnly = c(main(`  char buf[4];\n  int n = snprintf(buf, 10, "hi");\n  printf("%d:%s\\n", n, buf);`));
    expect(errors(warnOnly)).toEqual([]);
    expect(warnings(warnOnly)).toEqual([expect.objectContaining({ code: "buffer-size-exceeded" })]);
    expect(warnOnly.stdout).toBe("2:hi\n");

    const oob = c(main(`  char buf[4];\n  snprintf(buf, 10, "overflow");`));
    expect(warnings(oob)).toEqual([expect.objectContaining({ code: "buffer-size-exceeded" })]);
    expect(errors(oob)).toEqual([expect.objectContaining({ code: "buffer-overflow" })]);
  });

  it("requires <stdio.h> in standard-c and works directly on arduino-esp32", () => {
    const missing = c(`int main(void) { char b[4]; snprintf(b, 4, "a"); return 0; }`);
    expect(errors(missing)[0]).toMatchObject({ code: "implicit-declaration" });

    const sketch = esp(
      `void setup() {
  Serial.begin(115200);
  char msg[16];
  int n = snprintf(msg, sizeof(msg), "ADC=%u", 2048u);
  Serial.println(msg);
  Serial.println(n);
}
void loop() {}`,
      { maxLoopIterations: 0 },
    );
    expect(errors(sketch)).toEqual([]);
    expect(sketch.stdout).toBe("ADC=2048\r\n8\r\n");
  });
});

describe("Little-Endian shared-byte union (ISO C11 6.7.2.1)", () => {
  it("aliases uint32_t, bytes[4], and IEEE-754 float in Little-Endian order", () => {
    const r = c(
      main(
        `  Packet p;
  p.raw = 0x12345678u;
  printf("%02x %02x %02x %02x\\n", p.bytes[0], p.bytes[1], p.bytes[2], p.bytes[3]);
  p.bytes[0] = 0xAA;
  printf("0x%08x\\n", p.raw);
  p.f = 1.0f;
  printf("0x%08x\\n", p.raw);
  printf("size=%u\\n", (unsigned)sizeof(union RawPacket));`,
        `typedef union RawPacket { uint32_t raw; uint8_t bytes[4]; float f; } Packet;`,
      ),
    );
    expect(errors(r)).toEqual([]);
    expect(r.stdout).toBe("78 56 34 12\n0x123456aa\n0x3f800000\nsize=4\n");
    const snap = r.memorySnapshots.at(-2)?.callStack[0]?.locals.find((v) => v.name === "p");
    expect(snap).toMatchObject({ type: "RawPacket", size: 4, bytes: [0x00, 0x00, 0x80, 0x3f] });
    expect(snap?.children?.map((f) => f.offset)).toEqual([0, 0, 0]);
  });

  it("supports forward declarations, { expr } zero-fill init, -> access, memcpy/memset, and pass-by-value", () => {
    const r = c(
      main(
        `  union U u = { 0x1234 };
  union U *ptr = &u;
  printf("%08x %04x\\n", ptr->whole, u.lo);
  union U copy = echo(u);
  printf("%08x\\n", copy.whole);
  memset(&u, 0, sizeof(u));
  printf("%08x\\n", u.whole);
  uint8_t src[4] = { 0x01, 0x02, 0x03, 0x04 };
  memcpy(&u, src, 4);
  printf("%08x\\n", u.whole);`,
        `union U;
union U { uint16_t lo; uint32_t whole; };
union U echo(union U x) { return x; }`,
      ),
    );
    expect(errors(r)).toEqual([]);
    expect(r.stdout).toBe("00001234 1234\n00001234\n00000000\n04030201\n");
  });

  it("allows union tag-as-type in arduino-esp32 (C++ mode) and rounds size to max alignment", () => {
    const r = esp(
      `union Aligned { char buf[5]; uint32_t word; };
void setup() {
  Serial.begin(115200);
  Aligned a = { 0 };
  a.word = 0x04030201u;
  Serial.println((unsigned)sizeof(Aligned));
  Serial.println((int)a.buf[0]);
}
void loop() {}`,
      { maxLoopIterations: 0 },
    );
    expect(errors(r)).toEqual([]);
    expect(r.stdout).toBe("8\r\n1\r\n");
  });
});

describe("Scope-safe intra-function goto and labeled statements", () => {
  it("supports single-exit goto cleanup freeing heap memory and label before closing brace", () => {
    const r = c(
      main(`  int *buf = malloc(16);
  int status = -1;
  if (buf != NULL) {
    int tmp = 99;
    if (tmp > 50) {
      status = 0;
      goto cleanup;
    }
  }
cleanup:
  free(buf);
  printf("status=%d\\n", status);
  if (status == 0) {
    goto done;
  done:
  }`),
    );
    expect(errors(r)).toEqual([]);
    expect(warnings(r)).toEqual([]);
    expect(r.stdout).toBe("status=0\n");
  });

  it("supports backward goto retry loop and stops infinite goto at maxSteps", () => {
    const r = c(
      main(`  int tries = 0;
retry:
  int local = tries + 10;
  tries++;
  if (tries < 3) goto retry;
  printf("tries=%d local=%d\\n", tries, local);`),
    );
    expect(errors(r)).toEqual([]);
    expect(r.stdout).toBe("tries=3 local=12\n");

    const inf = c(main(`spin:\n  goto spin;`), "", { maxSteps: 40 });
    expect(inf.terminatedByGuard).toBe("maxSteps");
    expect(errors(inf)[0]).toMatchObject({ code: "max-steps" });
  });

  it("ends exited block scopes so pointers to abandoned locals become dangling", () => {
    const r = c(
      main(`  int *p = NULL;
  for (int i = 0; i < 2; i++) {
    int scoped = i + 5;
    p = &scoped;
    goto escaped;
  }
escaped:
  printf("%d\\n", *p);`),
    );
    expect(errors(r)[0]).toMatchObject({ code: "dangling-pointer" });
  });

  it("rejects duplicate and undefined labels within a function, while allowing same label in different functions", () => {
    const dup = c(main(`ok: ;\nok: ;`));
    expect(errors(dup)[0]).toMatchObject({ code: "duplicate-label" });

    const undef = c(main(`goto nowhere;`));
    expect(errors(undef)[0]).toMatchObject({ code: "undefined-label" });

    const separate = c(
      main(
        `  goto end;\nend:\n  printf("%d\\n", helper());`,
        `int helper(void) { goto end; end: return 7; }`,
      ),
    );
    expect(errors(separate)).toEqual([]);
    expect(separate.stdout).toBe("7\n");
  });
});

describe("Compact ASCII StepNarration metadata", () => {
  const isAscii = (value: string) => /^[\x20-\x7e]*$/.test(value);

  it("emits ASCII narration across standard-c statements, stdio, heap, and goto", () => {
    const r = c(
      main(
        `  int x = 1;
  x = 2;
  if (x == 2) x = 3;
  for (int i = 0; i < 1; i++) {}
  int *p = malloc(4);
  free(p);
  char b[16];
  snprintf(b, sizeof(b), "%d", x);
  printf("%s\\n", b);
  int v = 0;
  scanf("%d", &v);
  goto done;
done:
  return v;`,
      ),
      "7\n",
    );
    expect(errors(r)).toEqual([]);
    const ops = new Set(r.steps.flatMap((s) => (s.narration ? [s.narration.op] : [])));
    for (const expected of ["decl", "assign", "branch", "loop", "heap-alloc", "heap-free", "io-write", "io-read", "goto", "return"]) {
      expect(ops.has(expected as never), expected).toBe(true);
    }
    for (const s of r.steps) {
      if (!s.narration) continue;
      expect(isAscii(s.narration.actorFrom)).toBe(true);
      expect(isAscii(s.narration.actorTo)).toBe(true);
      expect(isAscii(s.narration.busKind)).toBe(true);
      expect(isAscii(s.narration.op)).toBe(true);
      if (s.narration.packetLabel) expect(isAscii(s.narration.packetLabel)).toBe(true);
    }
  });

  it("emits ASCII narration across ESP32 GPIO, PWM, ADC, Wire, LCD, Serial, ISR, and network calls", () => {
    const r = esp(
      `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <WiFi.h>
#include <ThingSpeak.h>
#include <BlynkSimpleEsp32.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
WiFiClient client;
void IRAM_ATTR onBtn() { volatile int k = 1; }
void setup() {
  Serial.begin(115200);
  pinMode(23, OUTPUT);
  digitalWrite(23, HIGH);
  pinMode(4, INPUT_PULLUP);
  int b = digitalRead(4);
  ledcAttach(18, 5000, 8);
  ledcWrite(18, 128);
  int a = analogRead(34);
  Wire.begin();
  lcd.init();
  lcd.print(a + b);
  attachInterrupt(digitalPinToInterrupt(4), onBtn, FALLING);
  WiFi.begin("s", "p");
  ThingSpeak.begin(client);
  Blynk.begin("t", "s", "p");
  delay(20);
}
void loop() {}`,
      {
        maxLoopIterations: 0,
        analogLevels: { 34: 2048 },
        pinEvents: [{ atMs: 10, pin: 4, level: "LOW" }],
      },
    );
    expect(errors(r)).toEqual([]);
    const ops = new Set(r.steps.flatMap((s) => (s.narration ? [s.narration.op] : [])));
    for (const expected of ["serial-io", "gpio-mode", "gpio-write", "gpio-read", "pwm-write", "adc-read", "i2c-tx", "lcd-write", "isr-enter", "net-tx"]) {
      expect(ops.has(expected as never), expected).toBe(true);
    }
    for (const s of r.steps) {
      if (!s.narration) continue;
      expect(isAscii(s.narration.actorFrom)).toBe(true);
      expect(isAscii(s.narration.actorTo)).toBe(true);
      expect(isAscii(s.narration.busKind)).toBe(true);
      expect(isAscii(s.narration.op)).toBe(true);
      if (s.narration.packetLabel) expect(isAscii(s.narration.packetLabel)).toBe(true);
    }
  });

  it("narrates attachInterrupt as gpio-mode and reserves isr-enter for actual pinEvent invocations", () => {
    const sketch = `void IRAM_ATTR onBtn() { volatile int k = 1; }
void setup() {
  pinMode(4, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(4), onBtn, FALLING);
  delay(20);
}
void loop() {}`;
    const noEvent = esp(sketch, { maxLoopIterations: 0 });
    expect(errors(noEvent)).toEqual([]);
    expect(noEvent.steps.some((s) => s.narration?.op === "isr-enter")).toBe(false);
    expect(noEvent.steps.some((s) =>
      s.narration?.actorFrom === "cpu" &&
      s.narration?.actorTo === "gpio" &&
      s.narration?.busKind === "gpio" &&
      s.narration?.op === "gpio-mode" &&
      s.narration?.packetLabel === "GPIO4:irq"
    )).toBe(true);

    const withEvent = esp(sketch, {
      maxLoopIterations: 0,
      pinEvents: [{ atMs: 10, pin: 4, level: "LOW" }],
    });
    expect(errors(withEvent)).toEqual([]);
    expect(withEvent.steps.some((s) => s.function === "onBtn" && s.narration?.op === "isr-enter")).toBe(true);
  });

  it("preserves outer I/O narration for Serial.println, snprintf, and printf over nested argument calls", () => {
    const sketch = `void setup() {
  Serial.begin(115200);
  pinMode(4, INPUT_PULLUP);
  char buf[16];
  Serial.println(analogRead(34));
  snprintf(buf, sizeof(buf), "%d", digitalRead(4));
}
void loop() {}`;
    const r = esp(sketch, { maxLoopIterations: 0, analogLevels: { 34: 2048 } });
    expect(errors(r)).toEqual([]);
    expect(r.steps.find((s) => s.line === 5)?.narration).toMatchObject({
      op: "serial-io",
      packetLabel: "Serial.println",
    });
    expect(r.steps.find((s) => s.line === 6)?.narration).toMatchObject({
      op: "io-write",
      packetLabel: "snprintf",
    });

    const std = c(main(`  printf("%d\\n", getchar());`), "A");
    expect(errors(std)).toEqual([]);
    expect(std.steps.find((s) => s.line === 7)?.narration).toMatchObject({
      op: "io-write",
      packetLabel: "printf",
    });
  });

  it("maintains pointer soundness inside a union in both directions", () => {
    const toScalar = c(
      main(
        `  int x = 42;
  union Alias u;
  u.raw = 0x12345678u;
  u.p = &x;
  uint32_t v = u.raw;
  printf("%u\\n", v);`,
        `union Alias { uint32_t raw; int *p; };`,
      ),
    );
    expect(errors(toScalar)).toEqual([]);
    expect(warnings(toScalar)).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: "uninitialized" })]),
    );

    const toPointer = c(
      main(
        `  int x = 42;
  union Alias u;
  u.p = &x;
  u.raw = 0x12345678u;
  printf("%d\\n", *u.p);`,
        `union Alias { uint32_t raw; int *p; };`,
      ),
    );
    expect(errors(toPointer)).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: "uninitialized" })]),
    );
  });

  it("supports backward goto past a local declaration inside switch without redefinition", () => {
    const r = c(
      main(`  int mode = 1;
  int tries = 0;
  switch (mode) {
    case 1:
    retry:
      int local = tries + 10;
      tries++;
      if (tries < 3) goto retry;
      printf("%d:%d\\n", tries, local);
      break;
  }`),
    );
    expect(errors(r)).toEqual([]);
    expect(r.stdout).toBe("3:12\n");

    const dangling = c(
      main(`  int mode = 1;
  int tries = 0;
  int *stale = NULL;
  switch (mode) {
    case 1:
    retry:
      int local = tries + 10;
      if (tries == 0) {
        stale = &local;
        tries++;
        goto retry;
      }
      printf("%d\\n", *stale);
      break;
  }`),
    );
    expect(errors(dangling)[0]).toMatchObject({ code: "dangling-pointer" });
  });
});
