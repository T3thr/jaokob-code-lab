// @vitest-environment happy-dom
import { emptyResult, type RunResult, runCpp, type VariableSnapshot } from "@cp/code-runner";
import { act, Profiler } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryView, type MemoryViewProps } from "./MemoryView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const int = (name: string, value: number | null): VariableSnapshot => ({
  name,
  type: "int",
  size: 4,
  value: value === null ? "?" : `${value}`,
  bytes: value === null ? null : [value & 255, (value >> 8) & 255, 0, 0],
});
type Frame = { function: string; line: number; locals: VariableSnapshot[] };

/** One step per entry: the innermost frame gives the line, as the runner reports it. */
function trace(...stacks: Frame[][]): RunResult {
  return {
    ...emptyResult({ sourceCode: "", executionProfile: "standard-c" }),
    steps: stacks.map((stack, index) => ({
      index,
      line: stack.at(-1)?.line ?? 0,
      event: "statement",
      function: stack.at(-1)?.function ?? "main",
      depth: stack.length,
      clockMs: 0,
    })),
    memorySnapshots: stacks.map((callStack, step) => ({
      step,
      callStack,
      globals: [int("total", 0)],
    })),
  };
}
const main = (line: number, balance: number | null): Frame => ({
  function: "main",
  line,
  locals: [int("balance", balance), int("fee", 5)],
});
const atm = () =>
  trace(
    [main(3, null)],
    [main(4, 1000)],
    [main(4, 1000), { function: "deposit", line: 9, locals: [int("balance", 1000)] }],
    [main(5, 1500)],
  );

let root: Root | null = null;
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.useRealTimers();
});

function mount(props: MemoryViewProps) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const render = (next: MemoryViewProps) => act(() => root?.render(<MemoryView {...next} />));
  render(props);
  return render;
}
const button = (name: string) => {
  const found = [...document.querySelectorAll("button")].find((b) => b.textContent === name);
  if (!found) throw new Error(`no button ${name}`);
  return found;
};
const press = (name: string) => act(() => button(name).click());
const at = () => document.body.textContent?.match(/ขั้น (\d+)\/(\d+)/)?.[0];
const wrote = () =>
  [...document.querySelectorAll("tr[data-changed] th")].map((th) => th.textContent);

describe("<MemoryView /> stepping", () => {
  it("steps forward and back, stays inside the trace and resets", () => {
    mount({ result: atm() });
    expect(at()).toBe("ขั้น 1/4");
    press("ถอย");
    expect(at()).toBe("ขั้น 1/4");
    press("ถัดไป");
    press("ถัดไป");
    expect(at()).toBe("ขั้น 3/4");
    press("ถอย");
    expect(at()).toBe("ขั้น 2/4");
    for (let i = 0; i < 5; i++) press("ถัดไป");
    expect(at()).toBe("ขั้น 4/4");
    expect(button("ถัดไป").getAttribute("aria-disabled")).toBe("true");
    press("เริ่มใหม่");
    expect(at()).toBe("ขั้น 1/4");
  });

  it("marks only what the step wrote, and says what it was", () => {
    mount({ result: atm() });
    expect(wrote()).toEqual([]);
    press("ถัดไป");
    expect(wrote()).toEqual(["balance"]);
    expect(document.body.textContent).toContain("เพิ่งเขียน");
    press("ถัดไป");
    // The pushed frame's copy is new; main's own balance did not move.
    expect(wrote()).toEqual(["balance"]);
    expect(
      document.querySelector("tr[data-changed]")?.closest("section > div")?.textContent,
    ).toContain("deposit()");
    press("ถัดไป");
    expect(wrote()).toEqual(["balance"]);
    expect(document.body.textContent).toContain("เปลี่ยนจาก 1000");
  });

  it("tells shadowed variables with one name apart", () => {
    const loop = (inner: number) => [
      { function: "main", line: 2, locals: [int("i", 7), int("i", inner)] },
    ];
    mount({ result: trace(loop(0), loop(1)) });
    press("ถัดไป");
    expect(wrote()).toEqual(["i"]);
    expect(document.body.textContent).toContain("เปลี่ยนจาก 0");
  });
});

describe("<MemoryView /> play", () => {
  const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it("plays to the end, stops its timer there and replays from the start", () => {
    mount({ result: atm() });
    press("เล่น");
    expect(vi.getTimerCount()).toBe(1);
    tick(800);
    expect(at()).toBe("ขั้น 2/4");
    tick(8000);
    expect(at()).toBe("ขั้น 4/4");
    expect(vi.getTimerCount()).toBe(0);
    press("เล่น");
    expect(at()).toBe("ขั้น 1/4");
    tick(800);
    expect(at()).toBe("ขั้น 2/4");
  });

  it("pauses on request and when the learner steps by hand", () => {
    mount({ result: atm() });
    press("เล่น");
    press("หยุด");
    tick(5000);
    expect(at()).toBe("ขั้น 1/4");
    press("เล่น");
    press("ถัดไป");
    tick(5000);
    expect(at()).toBe("ขั้น 2/4");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ignores Play on a one-step trace, which has nowhere to go", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const onRender = vi.fn();
    act(() =>
      root?.render(
        <Profiler id="view" onRender={onRender}>
          <MemoryView result={trace([main(3, null)])} />
        </Profiler>,
      ),
    );
    expect(button("เล่น").getAttribute("aria-disabled")).toBe("true");
    onRender.mockClear();
    press("เล่น");
    // No render means no state moved, `playing` included.
    expect(onRender).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("drops the timer and the position when a new result arrives, and on unmount", () => {
    const render = mount({ result: atm() });
    press("เล่น");
    tick(1600);
    render({ result: atm() });
    expect(at()).toBe("ขั้น 1/4");
    expect(vi.getTimerCount()).toBe(0);
    press("เล่น");
    act(() => root?.unmount());
    root = null;
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("<MemoryView /> onStepLineChange", () => {
  it("reports each step's line, then null without a trace and on unmount", () => {
    const onStepLineChange = vi.fn();
    const render = mount({ result: atm(), onStepLineChange });
    press("ถัดไป");
    press("ถัดไป");
    render({ result: null, onStepLineChange });
    expect(onStepLineChange.mock.calls.map(([line]) => line)).toEqual([3, 4, 9, null]);
    render({ result: atm(), onStepLineChange });
    act(() => root?.unmount());
    root = null;
    expect(onStepLineChange.mock.calls.map(([line]) => line)).toEqual([3, 4, 9, null, 3, null]);
  });

  it("reports again for a new result that opens on the same line", () => {
    const onStepLineChange = vi.fn();
    const render = mount({ result: atm(), onStepLineChange });
    render({ result: atm(), onStepLineChange });
    expect(onStepLineChange.mock.calls).toEqual([[3], [3]]);
  });

  it("still works without the callback or a result", () => {
    mount({ result: null });
    expect(document.body.textContent).toContain("กดรัน");
  });
});

describe("<MemoryView /> onInspect (FR-P25-GAM-001)", () => {
  it("fires when the learner moves or plays, not when a result shows or a button has nowhere to go", () => {
    const onInspect = vi.fn();
    const render = mount({ result: null, onInspect });
    render({ result: atm(), onInspect });
    press("ถอย");
    press("เริ่มใหม่");
    expect(onInspect).not.toHaveBeenCalled();
    press("ถัดไป");
    expect(onInspect).toHaveBeenCalledTimes(1);
    press("เล่น");
    expect(onInspect).toHaveBeenCalledTimes(2);
  });
});

describe("<MemoryView /> heap", () => {
  const run = (body: string) =>
    runCpp({
      executionProfile: "standard-c",
      sourceCode: `#include <stdlib.h>\nint main(void) {\n${body}\n  return 0;\n}\n`,
    });
  const blocks = () =>
    [...document.querySelectorAll<HTMLElement>("[data-heap]")].map((node) => node.dataset.heap);
  const freed = () =>
    [...document.querySelectorAll("[data-freed]")].map((node) => node.textContent);
  const heapWrites = () =>
    [...document.querySelectorAll("[data-heap] tr[data-changed] th")].map((th) => th.textContent);

  it("lists live blocks, marks new and written ones, and says what a step freed", () => {
    mount({
      result: run(
        "  int *p = malloc(2 * sizeof(int));\n  int *q = calloc(1, 4);\n  p[1] = 7;\n  free(p);\n  *q = 5;\n  free(q);",
      ),
    });
    expect(document.querySelector('section[aria-label="Heap"]')).toBeNull();
    press("ถัดไป");
    expect(blocks()).toEqual(["heap#1"]);
    const block = document.querySelector("[data-heap]");
    expect(block?.textContent).toContain("จองที่บรรทัด 3 · 8 B");
    expect(block?.textContent).toContain("เพิ่งจอง");
    expect(heapWrites()).toEqual([]);
    press("ถัดไป");
    expect(blocks()).toEqual(["heap#1", "heap#2"]);
    press("ถัดไป");
    expect(heapWrites()).toEqual(["[1]+4"]);
    expect(document.querySelectorAll('[data-edge="stack-heap"]')).toHaveLength(2);
    press("ถัดไป");
    expect(blocks()).toEqual(["heap#2"]);
    expect(freed()).toEqual(["heap#1 คืนด้วย free() แล้ว (8 ไบต์)"]);
    // The dangling pointer keeps its row in the graph, without an arrow.
    expect(document.querySelectorAll('[data-edge="stack-heap"]')).toHaveLength(1);
    expect(document.querySelector("svg[role=img]")?.textContent).toContain("คืนแล้ว");
    press("ถัดไป");
    expect(freed()).toEqual([]);
    expect(document.body.textContent).toContain("เปลี่ยนจาก 0");
    press("ถัดไป");
    expect(blocks()).toEqual([]);
    expect(freed()).toEqual(["heap#2 คืนด้วย free() แล้ว (4 ไบต์)"]);
  });

  it("calls only unset values unwritten, not pointers and arrays that hold something", () => {
    mount({ result: run("  int *p = malloc(4);\n  int *w;\n  *p = 1;\n  free(p);") });
    for (let i = 0; i < 2; i++) press("ถัดไป");
    const cells = [...document.querySelectorAll('section[aria-label="Call stack"] tbody tr')].map(
      (row) => [row.children[0]?.textContent, row.children[3]?.textContent],
    );
    expect(cells).toEqual([
      ["p", ""],
      ["w", "ยังไม่ถูกเขียน"],
    ]);
    expect(document.querySelector("[data-heap]")?.textContent).toContain("ยังไม่ถูกเขียน");
  });

  it("says when a block or the list of blocks is cut short", () => {
    mount({ result: run("  int *p = malloc(4000);\n  for (int i = 0; i < 90; i++) malloc(4);") });
    press("ถัดไป");
    expect(document.body.textContent).toContain("แสดง 256 ช่องแรกจาก 1000 ช่อง");
    act(() => root?.unmount());
    mount({ result: run("  for (int i = 0; i < 90; i++) malloc(4);") });
    act(() => document.querySelector<HTMLButtonElement>('[aria-label="ข้ามไป 24 ขั้น"]')?.click());
    for (let i = 0; i < 6; i++)
      act(() => document.querySelector<HTMLButtonElement>('[aria-label="ข้ามไป 24 ขั้น"]')?.click());
    expect(blocks()).toHaveLength(64);
    expect(document.body.textContent).toMatch(/ยังมีกล่องบน Heap อีก \d+ กล่องที่ไม่ได้แสดง/);
  });

  it("does not call a block freed when it only stopped fitting in the snapshot (W10-03)", () => {
    mount({
      result: runCpp({
        executionProfile: "standard-c",
        sourceCode: `#include <stdlib.h>
struct Six { int a, b, c, d, e, f; };
int main(void) {
  int *fill = malloc(252 * sizeof(int));
  void *raw = malloc(sizeof(struct Six));
  struct Six *s = raw;
  s->a = 1;
  free(s);
  free(fill);
  return 0;
}
`,
      }),
    });
    for (let i = 0; i < 2; i++) press("ถัดไป");
    expect(blocks()).toEqual(["heap#1", "heap#2"]);
    press("ถัดไป");
    expect(blocks()).toEqual(["heap#1"]);
    expect(freed()).toEqual([]);
    expect(document.body.textContent).toContain("ยังมีกล่องบน Heap อีก 1 กล่องที่ไม่ได้แสดง");
  });

  it("says when an array inside a block is cut short", () => {
    mount({
      result: runCpp({
        executionProfile: "standard-c",
        sourceCode:
          "#include <stdlib.h>\nstruct Big { char log[4000]; int n; };\nint main(void) {\n  struct Big *b = malloc(sizeof *b);\n  b->n = 1;\n  free(b);\n}\n",
      }),
    });
    press("ถัดไป");
    expect(document.querySelector("[data-heap]")?.textContent).toContain(
      "แสดง 256 ช่องแรกจาก 4000 ช่อง",
    );
  });

  it("turns ligatures off, so -> in a value stays two characters (W10-02)", () => {
    mount({ result: run("  int a = 1;") });
    expect(
      document
        .querySelector('section[aria-label="Call stack"]')
        ?.closest('[class*="font-variant-ligatures:none"]'),
    ).not.toBeNull();
  });

  it("a timeline click moves the stepper, stops playing and reports the line", () => {
    const onStepLineChange = vi.fn();
    mount({ result: run("  int a = 1;\n  a = 2;\n  a = 3;"), onStepLineChange });
    press("เล่น");
    const node = document.querySelectorAll<HTMLButtonElement>("ol button[data-kind]")[2];
    act(() => node?.click());
    expect(at()).toBe("ขั้น 3/5");
    expect(button("เล่น")).toBeTruthy();
    expect(vi.getTimerCount()).toBe(0);
    expect(onStepLineChange).toHaveBeenLastCalledWith(5);
    press("ถอย");
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain("บรรทัด 4");
  });
});

describe("<MemoryView /> reading order (DR-W14-001)", () => {
  it("shows the variables before the drawing of the run, and names its slider", () => {
    mount({ result: atm() });
    const stack = document.querySelector('section[aria-label="Call stack"]');
    const flow = document.querySelector('[data-slot="execution-flow"]');
    expect(stack && flow && stack.compareDocumentPosition(flow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelector('input[type="range"]')?.getAttribute("name")).toBe("trace-step");
  });
});
