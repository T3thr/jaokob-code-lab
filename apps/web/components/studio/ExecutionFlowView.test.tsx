// @vitest-environment happy-dom
import {
  type HardwareInputs,
  type MemorySnapshot,
  type RunResult,
  runCpp,
  type VariableSnapshot,
} from "@cp/code-runner";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GRAPH_LIMIT, pointerGraph } from "@/lib/pointer-graph";
import { clip } from "@/lib/svg";
import { ExecutionFlowView } from "./ExecutionFlowView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

const c = (body: string, before = "", stdin = "") =>
  runCpp({
    executionProfile: "standard-c",
    stdin,
    // Body lines start on line 4.
    sourceCode: `#include <stdio.h>\n#include <stdlib.h>\n${before}int main(void) {\n${body}\n  return 0;\n}\n`,
  });
const sketch = (sourceCode: string, hardwareInputs: HardwareInputs = {}) =>
  runCpp({
    executionProfile: "arduino-esp32",
    sourceCode,
    hardwareInputs: { maxLoopIterations: 1, ...hardwareInputs },
  });

/** Holds the step the way MemoryView does. */
function Host({
  result,
  start,
  bits,
  onSelectStep,
}: {
  result: RunResult;
  start: number;
  bits: boolean;
  onSelectStep: (index: number) => void;
}) {
  const [index, setIndex] = useState(start);
  return (
    <ExecutionFlowView
      result={result}
      index={index}
      bits={bits}
      onSelectStep={(next) => {
        onSelectStep(next);
        setIndex(next);
      }}
    />
  );
}

function mount(result: RunResult, start = 0, bits = false) {
  const onSelectStep = vi.fn();
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(<Host result={result} start={start} bits={bits} onSelectStep={onSelectStep} />),
  );
  return onSelectStep;
}
const nodes = () => [...document.querySelectorAll<HTMLButtonElement>("ol button[data-kind]")];
const current = () => document.querySelector<HTMLButtonElement>('[aria-current="step"]');
const press = (key: string) =>
  act(() => current()?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
const text = (selector: string) => document.querySelector(selector)?.textContent;
/** The step arriving at a line. */
const stepAt = (r: RunResult, line: number) => r.steps.findIndex((s) => s.line === line);

const LIST = "struct Node {\n  int value;\n  struct Node *next;\n};\n";
/** Lines 8 to 14 of the program: two linked nodes, then both freed. */
const linked = () =>
  c(
    `  struct Node *a = malloc(sizeof *a);
  struct Node *b = malloc(sizeof *b);
  a->next = b;
  b->next = NULL;
  free(b);
  free(a);`,
    LIST,
  );

describe("timeline", () => {
  it("shows line, function, kind and clock of each step and jumps on click", () => {
    const r = sketch(
      `void onEdge() {\n  digitalWrite(2, HIGH);\n}
void setup() {
  pinMode(4, INPUT_PULLUP);
  attachInterrupt(4, onEdge, FALLING);
  for (int i = 0; i < 1; i++) delay(50);
}
void loop() {}
`,
      { pinEvents: [{ atMs: 20, pin: 4, level: "LOW" }] },
    );
    const onSelectStep = mount(r);
    expect(nodes().map((n) => n.dataset.kind)).toEqual(r.steps.map((s) => s.kind));
    const isr = nodes().find((n) => n.dataset.kind === "isr");
    expect(isr?.textContent).toContain("บรรทัด 2");
    expect(isr?.textContent).toContain("onEdge()");
    expect(isr?.textContent).toContain("isr");
    expect(isr?.textContent).toContain("20 ms");
    expect(isr?.getAttribute("aria-label")).toContain("ชั้นที่ 2");
    act(() => isr?.click());
    expect(onSelectStep).toHaveBeenCalledExactlyOnceWith(nodes().indexOf(isr as HTMLButtonElement));
    expect(current()).toBe(isr);
  });

  it("keeps a 10,000-step trace to one window and pages through it", () => {
    const r = c("  while (1) {}");
    expect(r.steps.length).toBe(10_000);
    const onSelectStep = mount(r);
    expect(nodes()).toHaveLength(24);
    const button = (label: string) =>
      document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
    expect(button("ย้อนไป 24 ขั้น")?.getAttribute("aria-disabled")).toBe("true");
    act(() => button("ย้อนไป 24 ขั้น")?.click());
    expect(onSelectStep).not.toHaveBeenCalled();
    act(() => button("ข้ามไป 24 ขั้น")?.click());
    expect(onSelectStep).toHaveBeenLastCalledWith(24);
    expect(document.body.textContent).toContain("แสดงขั้นที่ 25 ถึง 48 จาก 10000");
  });

  it("is one tab stop, and arrow keys carry focus across windows", () => {
    const onSelectStep = mount(c("  while (1) {}"), 23);
    expect(nodes().filter((n) => n.tabIndex === 0)).toEqual([current()]);
    current()?.focus();
    press("ArrowRight");
    expect(onSelectStep).toHaveBeenLastCalledWith(24);
    expect(document.activeElement).toBe(current());
    expect(current()?.getAttribute("aria-label")).toContain("ขั้นที่ 25 ");
    press("Home");
    expect(onSelectStep).toHaveBeenLastCalledWith(0);
    onSelectStep.mockClear();
    press("ArrowLeft");
    expect(onSelectStep).not.toHaveBeenCalled();
    press("End");
    expect(onSelectStep).toHaveBeenLastCalledWith(9_999);
  });

  it("does not take focus when something else moves the step", () => {
    const r = c("  int a = 1;\n  a = 2;");
    mount(r);
    act(() => nodes()[1]?.click());
    expect(document.activeElement).not.toBe(current());
  });
});

describe("pointer graph", () => {
  const graphAt = (r: RunResult, line: number) => {
    const snapshot = r.memorySnapshots[stepAt(r, line)];
    if (!snapshot) throw new Error(`no step on line ${line}`);
    return pointerGraph(snapshot);
  };
  const links = (r: RunResult, line: number) =>
    graphAt(r, line).edges.map((e) => [e.label, e.kind]);
  const rows = (r: RunResult, line: number) =>
    graphAt(r, line).stack.flatMap((box) => box.rows.map((row) => [row.name, row.dead]));

  it("links stack pointers to heap blocks and nodes to nodes", () => {
    const r = linked();
    expect(links(r, 11)).toEqual([
      ["a ชี้ไปที่ heap#1[0]", "stack-heap"],
      ["b ชี้ไปที่ heap#2[0]", "stack-heap"],
      ["heap#1[0].next ชี้ไปที่ heap#2[0]", "heap-heap"],
    ]);
    expect(graphAt(r, 12).heap.map((box) => box.rows.map((row) => [row.name, row.dead]))).toEqual([
      [
        ["value", undefined],
        ["next", undefined],
      ],
      [
        ["value", undefined],
        ["next", "null"],
      ],
    ]);
  });

  it("marks pointers left behind by free(), NULL and never set", () => {
    const r = c("  int *p = malloc(4);\n  int *q = NULL;\n  int *w;\n  free(p);\n  q = NULL;");
    expect(rows(r, 8)).toEqual([
      ["p", "freed"],
      ["q", "null"],
      ["w", "wild"],
    ]);
    expect(links(r, 8)).toEqual([]);
  });

  it("follows a parameter to the caller's variable, by type when the names match", () => {
    const r = c("  int n = 1;\n  inc(&n);", "void inc(int *n) {\n  *n += 1;\n}\n");
    const graph = graphAt(r, 4);
    expect(graph.stack.map((box) => box.title)).toEqual(["inc()", "main()"]);
    expect(graph.edges).toEqual([
      expect.objectContaining({ from: "f1.0", to: "f0.0", kind: "stack-stack" }),
    ]);
  });

  it("draws no arrow when two frames share the target's name", () => {
    const r = c(
      "  down(1);",
      "void down(int n) {\n  int *p = &n;\n  if (n) down(n - 1);\n  *p = 0;\n}\n",
    );
    const deepest = r.memorySnapshots.find(
      (s) => s.callStack.length === 3 && s.callStack[2]?.line === 5,
    );
    expect(deepest && pointerGraph(deepest).edges).toEqual([]);
    expect(deepest && pointerGraph(deepest).stack[0]?.rows[0]).toMatchObject({
      name: "p",
      dead: "ambiguous",
    });
  });

  it("points at struct fields, array elements and one past the end", () => {
    const r = c(
      "  struct Node s = {1, NULL};\n  int a[2] = {1, 2};\n  int *f = &s.value;\n  int *e = &a[1];\n  int *end = a + 2;\n  *f = 2;",
      LIST,
    );
    expect(links(r, 13).map(([label]) => label)).toEqual([
      "f ชี้ไปที่ s.value",
      "e ชี้ไปที่ a[1]",
      "end ชี้ไปที่ a[2]",
    ]);
    expect(graphAt(r, 13).edges.at(-1)?.to).toBe("f0.1");
  });

  it("leaves out code and string literals, which are neither stack nor heap", () => {
    const r = c('  const char *s = "hi";\n  int (*f)(void) = main;\n  printf("%s", s);');
    expect(graphAt(r, 6)).toEqual({ stack: [], heap: [], edges: [], omitted: 0 });
  });

  it("caps a huge frame and reports the rest", () => {
    const r = c(
      "  int x = 1;\n  int *many[200];\n  for (int i = 0; i < 200; i++) many[i] = &x;\n  x = 2;\n  malloc(4);\n  x = 3;",
    );
    const graph = graphAt(r, 9);
    const drawn = graph.stack.reduce((sum, box) => sum + box.rows.length, 0) + graph.heap.length;
    expect(drawn).toBeLessThanOrEqual(GRAPH_LIMIT);
    expect(graph.heap).toHaveLength(1);
    expect(graph.edges.length).toBeLessThanOrEqual(GRAPH_LIMIT);
    // The 137 pointers past the limit, and `x` itself.
    expect(graph.omitted).toBe(200 - (GRAPH_LIMIT - 1) + 1);
  });

  it("draws arrows with a readable label, token colors and no shared ids", () => {
    const r = linked();
    mount(r, stepAt(r, 11));
    const svg = document.querySelector("svg[role=img]");
    expect(svg?.querySelector("title")?.textContent).toContain("มีลูกศร 3 เส้น และกล่องบน Heap 2 กล่อง");
    expect(svg?.querySelectorAll('[data-edge="stack-heap"]')).toHaveLength(2);
    expect(svg?.querySelectorAll('[data-edge="heap-heap"]')).toHaveLength(1);
    expect(svg?.querySelectorAll("marker, linearGradient, radialGradient, filter")).toHaveLength(0);
    for (const node of svg?.querySelectorAll("[fill], [stroke]") ?? [])
      for (const name of ["fill", "stroke"])
        expect(node.getAttribute(name) ?? "none").toMatch(/^(?:none|var\(--color-[a-z-]+\))$/);
    expect(document.body.textContent).toContain("a ชี้ไปที่ heap#1[0]");
  });

  it("stays away from a run that never touches a pointer or the heap, at every step", () => {
    const r = c("  int a[3] = {1, 2, 3};\n  float x = 1.5f;\n  a[0] = 4;");
    for (const step of r.steps) {
      mount(r, step.index);
      expect(document.body.textContent).not.toContain("ตัวชี้ระหว่าง Stack กับ Heap");
      expect(document.querySelector("svg[role=img]")).toBeNull();
      expect(document.body.textContent).toContain("เส้นเวลาการทำงาน");
      act(() => root?.unmount());
    }
  });

  it("shows from the first step of a run that has a pointer later, only in a struct, or only on the heap", () => {
    for (const r of [
      c("  int a = 1;\n  int *p = &a;"),
      c("  struct Node n = {1, NULL};", LIST),
      c("  malloc(4);"),
    ]) {
      mount(r);
      expect(document.body.textContent).toContain("ตัวชี้ระหว่าง Stack กับ Heap");
      act(() => root?.unmount());
    }
  });

  it("says so at a step with nothing to draw yet, and tells how much a capped picture leaves out", () => {
    mount(c("  int a = 1;\n  int *p = &a;"));
    expect(document.body.textContent).toContain("ขั้นนี้ยังไม่มีตัวชี้หรือกล่องบน Heap ให้วาด");
    expect(document.querySelector("svg[role=img]")).toBeNull();
    act(() => root?.unmount());
    const leak = c("  for (int i = 0; i < 100; i++) malloc(4);");
    mount(leak, leak.steps.length - 2);
    expect(document.querySelectorAll('svg [data-box^="heap#"]')).toHaveLength(GRAPH_LIMIT / 2);
    expect(document.body.textContent).toContain("ยังเหลืออีก 68 รายการที่ไม่ได้วาด");
  });
});

describe("dead-pointer labels (W10-01)", () => {
  const variable = (name: string, type: string, value: string): VariableSnapshot => ({
    name,
    type,
    size: 4,
    value,
    bytes: null,
  });
  const LABELS = ["NULL", "ไม่ตั้งค่า", "คืนแล้ว", "นอกภาพ", "ชื่อซ้ำ"];
  /** One pointer per reason, under names long enough to compete for the row. */
  const pointers = () =>
    ["NULL", "?", "&heap#9[0]", "&elsewhere", "&n"].map((value, i) =>
      variable(`pointer_number_${i}`, "int *", value),
    );
  const snapshot = (heap?: MemorySnapshot["heap"]): MemorySnapshot => ({
    step: 0,
    callStack: [
      { function: "main", line: 1, locals: [variable("n", "int", "1")] },
      { function: "f", line: 1, locals: [variable("n", "int", "2"), ...pointers()] },
    ],
    globals: [],
    heap,
  });
  const block = (i: number, field: VariableSnapshot) => ({
    label: `heap#${i + 1}`,
    allocLine: 1,
    bytes: 4,
    typed: true,
    snapshot: {
      ...variable(`heap#${i + 1}`, "struct S[1]", ""),
      children: [{ ...variable("[0]", "struct S", ""), offset: 0, children: [field] }],
    },
  });
  const draw = (memory: MemorySnapshot) =>
    mount({ ...c("  int a = 1;"), memorySnapshots: [memory] });
  const values = (box: string) =>
    [...document.querySelectorAll(`[data-box^="${box}"] text[text-anchor="end"]`)].map(
      (node) => node.textContent,
    );

  it("prints every reason whole in the narrow stack box and in the heap box", () => {
    draw(snapshot(pointers().map((field, i) => block(i, field))));
    expect(values("f1")).toEqual(LABELS);
    expect(values("heap#")).toEqual(LABELS);
    // The names give way instead, and still use the room the short labels leave.
    const names = [...document.querySelectorAll('[data-box="f1"] text:not([text-anchor])')].map(
      (node) => node.textContent,
    );
    expect(names).toEqual([
      "f()",
      ...["pointer_nu…", "pointer_…", "pointer_n…", "pointer_…", "pointer_nu…"],
    ]);
  });

  it("prints every reason whole when only the stack is drawn", () => {
    draw(snapshot());
    expect(values("f1")).toEqual(LABELS);
  });

  it("measures Thai by its base letters and never cuts between a letter and its marks", () => {
    const text = "ยังไม่ตั้งค่าที่นี่";
    const columns = (s: string) => [...s.replace(/\p{Mn}/gu, "")].length;
    expect(columns(text)).toBeLessThan(text.length);
    expect(clip(text, columns(text) * 8.4 + 0.1)).toBe(text);
    for (let room = 2; room < columns(text); room++) {
      const cut = clip(text, room * 8.4 + 0.1);
      expect(cut.endsWith("…")).toBe(true);
      const kept = cut.slice(0, -1);
      expect(text.startsWith(kept)).toBe(true);
      expect(text.slice(kept.length)).not.toMatch(/^\p{Mn}/u);
      expect(columns(cut)).toBe(room);
    }
  });
});

describe("graph limits (W10-04)", () => {
  it("says a target is out of the picture when its row did not fit, and counts the row", () => {
    const r = c(
      "  int x = 1;\n  int *many[64];\n  for (int i = 0; i < 64; i++) many[i] = &x;\n  x = 2;",
    );
    const snapshot = r.memorySnapshots[stepAt(r, 7)];
    const graph = snapshot && pointerGraph(snapshot);
    const rows = graph?.stack.flatMap((box) => box.rows) ?? [];
    expect(rows).toHaveLength(GRAPH_LIMIT);
    expect(new Set(rows.map((row) => row.dead))).toEqual(new Set(["unseen"]));
    expect(graph?.edges).toEqual([]);
    expect(graph?.omitted).toBe(1);
    mount(r, stepAt(r, 7));
    expect(document.querySelector("svg[role=img]")?.textContent).not.toContain("&x");
    expect(document.querySelector("svg[role=img]")?.textContent).toContain("นอกภาพ");
  });

  it("never leaves a raw address on a row whose arrow passed the limit", () => {
    const r = c(
      `  struct Four *t[20];
  for (int i = 0; i < 20; i++) {
    t[i] = malloc(sizeof(struct Four));
    t[i]->a = t[i]->b = t[i]->c = t[i]->d = t[0];
  }
  t[0] = t[1];`,
      "struct Four {\n  struct Four *a, *b, *c, *d;\n};\n",
    );
    const snapshot = r.memorySnapshots[stepAt(r, 12)];
    const graph = snapshot && pointerGraph(snapshot);
    expect(graph?.edges).toHaveLength(GRAPH_LIMIT);
    const linked = new Set(graph?.edges.map((edge) => edge.from));
    const bare = [...(graph?.stack ?? []), ...(graph?.heap ?? [])]
      .flatMap((box) => box.rows)
      .filter((row) => row.value.startsWith("&") && !row.dead && !linked.has(row.id));
    expect(bare).toEqual([]);
  });

  it("counts the cells of a capped block the way the heap table does", () => {
    const more = (r: RunResult, line: number) => {
      const snapshot = r.memorySnapshots[stepAt(r, line)];
      const box = snapshot && pointerGraph(snapshot).heap[0];
      return box && [box.rows.length, box.more];
    };
    expect(more(c("  int *p = malloc(1000 * sizeof(int));\n  p[0] = 1;"), 5)).toEqual([4, 996]);
    const node = c(
      "  struct Node *p = malloc(500 * sizeof(struct Node));\n  p[0].value = 1;",
      LIST,
    );
    expect(more(node, 9)).toEqual([4, 996]);
    const big = c(
      "  struct Big *p = malloc(sizeof *p);\n  p->n = 1;",
      "struct Big {\n  char log[4000];\n  int n;\n};\n",
    );
    expect(more(big, 9)).toEqual([4, 3997]);
  });
});

describe("synced input, output and hardware", () => {
  const out = () => text('[data-slot="flow-stdout"]');

  it("shows only what was printed before the step, and all of it at the end", () => {
    const r = c('  printf("กบ\\n");\n  printf("สอง\\n");');
    mount(r);
    expect(out()).toBe("โปรแกรมยังไม่ได้พิมพ์อะไรออกมา");
    act(() => nodes()[1]?.click());
    expect(out()).toBe("กบ\n");
    act(() => nodes().at(-1)?.click());
    expect(out()).toBe("กบ\nสอง\n");
    expect(document.body.textContent).toContain("stdout ทั้งหมด");
  });

  it("keeps -> and != as the characters the program printed (W10-02)", () => {
    mount(c('  printf("10 -> 20");'), 1);
    const samp = document.querySelector('[data-slot="flow-stdout"]');
    expect(samp?.textContent).toBe("10 -> 20");
    expect(samp?.className).toContain("[font-variant-ligatures:none]");
  });

  it("keeps the tail of a long output", () => {
    const r = c('  for (int i = 0; i < 3000; i++) printf("%d,", i % 10);');
    mount(r, r.steps.length - 1);
    expect(out()).toHaveLength(2000);
    expect(document.body.textContent).toContain("เฉพาะ 2000 ตัวอักษรท้าย");
  });

  it("lists stdin reads up to the step and marks the one on this line", () => {
    const r = c('  int a, b;\n  scanf("%d", &a);\n  scanf("%d", &b);', "", "12\n34\n");
    mount(r);
    const reads = () =>
      [...document.querySelectorAll('ol[aria-label="การอ่าน stdin ถึงขั้นนี้"] li')].map(
        (li) => li.textContent,
      );
    expect(reads()).toEqual([]);
    act(() => nodes()[1]?.click());
    expect(reads()).toEqual(['scanf() บรรทัด 5ได้ "12"บรรทัดนี้']);
    act(() => nodes()[3]?.click());
    expect(reads()).toEqual(['scanf() บรรทัด 5ได้ "12"', 'scanf() บรรทัด 6ได้ "\\n34"']);
  });

  it("replays GPIO, PWM, interrupts and the LCD up to the step", () => {
    const r = sketch(`#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
void onEdge() {}
void setup() {
  pinMode(23, OUTPUT);
  digitalWrite(23, HIGH);
  ledcAttach(18, 5000, 8);
  ledcWrite(18, 128);
  pinMode(4, INPUT_PULLUP);
  attachInterrupt(4, onEdge, FALLING);
  lcd.init();
  lcd.setCursor(0, 1);
  lcd.print("Hi");
}
void loop() {}
`);
    mount(r, 0, true);
    const pins = () =>
      [...document.querySelectorAll('ul[aria-label="สถานะขาถึงขั้นนี้"] li')].map(
        (li) => li.textContent,
      );
    expect(pins()).toEqual(["GPIO 23OUTPUT LOW"]);
    act(() => nodes()[1]?.click());
    expect(pins()).toEqual(["GPIO 23OUTPUT HIGH"]);
    act(() => nodes().at(-1)?.click());
    expect(pins()).toEqual([
      "GPIO 4INPUT_PULLUPFALLING → onEdge()",
      "GPIO 18PWM 50% · duty 128 = 0b10000000",
      "GPIO 23OUTPUT HIGH",
    ]);
    expect(text("figure samp")).toBe(`${" ".repeat(16)}\n${"Hi".padEnd(16)}`);
    expect(text('ol[aria-label="คำสั่งฮาร์ดแวร์ถึงขั้นนี้"]')).toContain('lcd.print("Hi")');
  });

  it("has no hardware panel for plain C", () => {
    mount(c("  int a = 1;"));
    expect(document.body.textContent).not.toContain("GPIO");
  });
});
