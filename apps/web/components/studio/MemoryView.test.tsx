// @vitest-environment happy-dom
import { emptyResult, type RunResult, type VariableSnapshot } from "@cp/code-runner";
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
