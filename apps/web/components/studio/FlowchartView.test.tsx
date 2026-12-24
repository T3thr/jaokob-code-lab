// @vitest-environment happy-dom
import { type CompatMode, type RunResult, runCpp } from "@cp/code-runner";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FLOW_DEBOUNCE_MS, FlowchartView } from "./FlowchartView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Mode = "standard-c" | "arduino-esp32";
let root: Root | null = null;
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.useRealTimers();
});

const run = (sourceCode: string, executionProfile: Mode = "standard-c"): RunResult =>
  runCpp({ sourceCode, executionProfile, hardwareInputs: { maxLoopIterations: 3 } });

const onSelectStep = vi.fn();
let edit: (code: string) => void = () => {};
/** Holds the code and the trace step the way the Workbench does. */
function Host({ code, result, mode }: { code: string; result: RunResult | null; mode: Mode }) {
  const [text, setText] = useState(code);
  const [step, setStep] = useState<number | null>(null);
  edit = setText;
  return (
    <FlowchartView
      code={text}
      mode={mode}
      compatMode={"strict" satisfies CompatMode}
      result={result}
      resultCode={result && code}
      step={step}
      onSelectStep={(index) => {
        onSelectStep(index);
        setStep(index);
      }}
    />
  );
}
function mount(code: string, result: RunResult | null = null, mode: Mode = "standard-c") {
  onSelectStep.mockClear();
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<Host code={code} result={result} mode={mode} />));
}
const type = (code: string) => act(() => edit(code));
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

const view = () => document.querySelector('[data-slot="flowchart"]') as HTMLElement;
const labels = () => document.querySelector("svg desc")?.textContent ?? "";
const pill = () => document.querySelector('[data-slot="typing"]')?.textContent;
const slot = (name: string) => document.querySelector(`dd[data-slot="${name}"]`)?.textContent;
const radio = (label: string) =>
  [...document.querySelectorAll("label")].find((l) => l.textContent === label)?.querySelector("input") as HTMLInputElement;
const pick = (label: string) => act(() => radio(label).click());
const box = (text: string) =>
  [...document.querySelectorAll<HTMLButtonElement>("button[data-node]")].find((b) => b.getAttribute("aria-label")?.includes(text));
const press = (text: string) => act(() => box(text)?.click());
/** Where every box and line stands; colors, and which line is painted over which, left out. */
const geometry = () =>
  [...document.querySelectorAll("svg path, svg polygon, svg rect")].map((n) => ["d", "points", "x", "y", "width", "height"].map((a) => n.getAttribute(a)).join()).sort();
const taken = () => [...document.querySelectorAll("svg [data-taken]")].map((n) => n.getAttribute("data-edge")).sort();

const OK = "int main(void) {\n  int x = 1;\n  return x;\n}\n";

describe("<FlowchartView /> while typing (FR-P26-FLOW-001)", () => {
  it(`redraws ${FLOW_DEBOUNCE_MS} ms after the last edit, not before`, () => {
    expect(FLOW_DEBOUNCE_MS).toBe(300);
    mount(OK);
    expect(labels()).toContain("int x = 1");
    type(OK.replace("1", "2"));
    wait(299);
    expect(labels()).toContain("int x = 1");
    // A new keystroke starts the wait again.
    type(OK.replace("1", "3"));
    wait(299);
    expect(labels()).toContain("int x = 1");
    wait(1);
    expect(labels()).toContain("int x = 3");
    expect(pill()).toBeUndefined();
  });

  it("keeps the last good drawing, dimmed and marked, through a syntax error and brings it back", () => {
    mount(OK);
    const before = geometry();
    type("int main(void) {\n  int x = ;\n");
    // Not on the keystroke itself: most of them end in code that parses.
    expect(pill()).toBeUndefined();
    wait(300);
    expect(pill()).toBe("กำลังพิมพ์...");
    expect(view().dataset.stale).toBe("true");
    expect(document.querySelector("svg")?.closest(".opacity-50")).not.toBeNull();
    expect(geometry()).toEqual(before);
    expect(labels()).toContain("int x = 1");
    // No banner, no alert, none of the parser's own words.
    expect(document.querySelector('[role="alert"], [role="status"]')).toBeNull();
    expect(view().textContent).not.toMatch(/error|expected|ผิดพลาด/i);

    // An emptied file on the way to a retyped one does not blank it either.
    type("");
    wait(300);
    expect(geometry()).toEqual(before);

    type(OK.replace("int x = 1", "int y = 9"));
    wait(300);
    expect([pill(), view().dataset.stale, labels().includes("int y = 9")]).toEqual([undefined, undefined, true]);
    expect(document.querySelector(".opacity-50")).toBeNull();
  });

  it("waits calmly when the very first code does not parse", () => {
    mount("int main(");
    expect([pill(), document.querySelector("svg")]).toEqual(["กำลังพิมพ์...", null]);
    type(OK);
    wait(300);
    expect(labels()).toContain("int x = 1");
  });
});

const FACT = `#include <stdio.h>
int fact(int n) {
  int below;
  if (n <= 1) return 1;
  below = fact(n - 1);
  return n * below;
}
int main(void) {
  int total = 0;
  for (int i = 0; i < 2; i++)
    total += i;
  printf("%d %d", fact(3), total);
  return 0;
}
`;

describe("<FlowchartView /> over a run", () => {
  it("shows every call of a function on one blueprint: arguments, values, way taken and what it returned", () => {
    mount(FACT, run(FACT));
    pick("fact()");
    expect(document.body.textContent).toContain("เรียก fact() ทั้งหมด 3 ครั้ง");
    const drawing = geometry();
    const seen = ["Call #1", "Call #2", "Call #3"].map((call) => {
      pick(call);
      expect(radio(call).checked).toBe(true);
      expect(geometry()).toEqual(drawing);
      return { args: slot("args"), locals: slot("locals")?.replace(/ขั้นที่.*/, ""), returned: slot("returned"), taken: taken() };
    });
    // n0 start, n1 below, n2 if, n3 return 1, n4 fact(n - 1), n5 return n * below, n6 end.
    const deeper = ["n0-n1", "n1-n2", "n2-n4", "n4-n5", "n5-n6"];
    expect(seen).toEqual([
      { args: "n = 3", locals: "below = 2", returned: "6", taken: deeper },
      { args: "n = 2", locals: "below = 1", returned: "2", taken: deeper },
      { args: "n = 1", locals: "below = ยังไม่ถูกเขียน", returned: "1", taken: ["n0-n1", "n1-n2", "n2-n3", "n3-n6"] },
    ]);
  });

  it("counts loop rounds, and a press on a box goes to each of its visits in turn", () => {
    const result = run(FACT);
    mount(FACT, result);
    expect(box("i < 2")?.getAttribute("aria-label")).toBe("บรรทัด 10 i < 2 วน 2 รอบ");
    expect(document.querySelector("svg")?.textContent).toContain("วน 2 รอบ");
    const visits = result.steps.filter((s) => s.line === 11).map((s) => s.index);
    expect(visits).toHaveLength(2);
    for (let i = 0; i < 3; i++) press("total += i");
    expect(onSelectStep.mock.calls.map(([index]) => index)).toEqual([visits[0], visits[1], visits[0]]);
    expect(box("total += i")?.getAttribute("aria-current")).toBe("step");
    // The init and update share the condition's line; the tracer has no stop of their own to go to.
    press("int i = 0");
    expect(result.steps[onSelectStep.mock.lastCall?.[0]]?.line).toBe(10);
  });

  it("counts a do-while from its first round, also inside another loop", () => {
    const code = "int main(void) {\n  int n = 0;\n  while (n < 4) {\n    do {\n      n++;\n    } while (n % 2);\n  }\n  return n;\n}\n";
    mount(code, run(code));
    expect(box("while (n < 4)")?.getAttribute("aria-label")).toContain("วน 2 รอบ");
    expect(box("while (n % 2)")?.getAttribute("aria-label")).toContain("วน 4 รอบ");
  });

  it("drops the overlay on the first edit and shows none for a run that failed", () => {
    mount(FACT, run(FACT));
    expect(taken().length).toBeGreaterThan(0);
    type(`${FACT}// one more word`);
    expect([taken(), box("printf")]).toEqual([[], undefined]);
    act(() => root?.unmount());
    const failing = "int main(void) {\n  int *p = 0;\n  return *p;\n}\n";
    mount(failing, run(failing));
    expect(document.querySelector("svg")).not.toBeNull();
    expect([taken(), slot("args"), box("return")]).toEqual([[], undefined, undefined]);
  });

  it("numbers each loop() pass of a sketch, and says when a function never ran", () => {
    const sketch = "int n = 0;\nvoid spare(int k) { n = k; }\nvoid setup() { n = 5; }\nvoid loop() {\n  n++;\n  if (n > 6) delay(10);\n}\n";
    mount(sketch, run(sketch, "arduino-esp32"), "arduino-esp32");
    // A sketch opens at setup(), which returns nothing.
    expect(radio("setup()").checked).toBe(true);
    expect(slot("returned")).toBe("ไม่มี (void)");
    pick("loop()");
    pick("Call #1");
    expect(document.querySelector('[data-branch="1"]')?.hasAttribute("data-taken")).toBe(false);
    pick("Call #3");
    expect(document.querySelector('[data-branch="1"]')?.hasAttribute("data-taken")).toBe(true);
    pick("spare()");
    expect(document.body.textContent).toContain("รอบนี้โปรแกรมไม่ได้เดินผ่านคำสั่งใดใน spare()");
    expect(document.querySelector("svg")).not.toBeNull();
  });

  it("pages through many calls instead of offering them all", () => {
    const code = "int f(int n) { return n; }\nint main(void) {\n  for (int i = 0; i < 20; i++) f(i);\n  return 0;\n}\n";
    mount(code, run(code));
    pick("f()");
    expect(document.querySelectorAll('input[type="radio"]')).toHaveLength(2 + 6);
    act(() => document.querySelector<HTMLButtonElement>('[aria-label="ชุดถัดไป"]')?.click());
    expect(radio("Call #7").checked).toBe(true);
    expect(slot("args")).toBe("n = 6");
    expect(document.body.textContent).toContain("Call #7 ถึง #12 จาก 20");
  });

  it("keeps every line of the drawing inside it, for branches, loops and a wide switch alike", () => {
    const cases = Array.from({ length: 9 }, (_, i) => `    case ${i}: if (k) { k = ${i}; continue; } break;`).join("\n");
    const code = `int main(void) {\n  int k = 1;\n  for (int i = 0; i < 9; i++) {\n    while (k > 9) { do k--; while (k > 5); }\n    switch (i) {\n${cases}\n    }\n  }\n  return 0;\n}\n`;
    mount(code, run(code));
    const [, , width, height] = (document.querySelector("svg")?.getAttribute("viewBox") ?? "").split(" ").map(Number) as [number, number, number, number];
    for (const path of document.querySelectorAll("svg [data-edge] path")) {
      const d = path.getAttribute("d") ?? "";
      const xs = [...d.matchAll(/[MH](-?[\d.]+)/g)].map((m) => Number(m[1]));
      const ys = [...d.matchAll(/(?:M-?[\d.]+ |V)(-?[\d.]+)/g)].map((m) => Number(m[1]));
      expect(Math.min(...xs, ...ys)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...xs)).toBeLessThanOrEqual(width);
      expect(Math.max(...ys)).toBeLessThanOrEqual(height);
    }
    for (const node of document.querySelectorAll("svg [fill], svg [stroke]"))
      for (const name of ["fill", "stroke"]) expect(node.getAttribute(name) ?? "none").toMatch(/^(?:none|var\(--color-[a-z-]+\))$/);
  });
});
