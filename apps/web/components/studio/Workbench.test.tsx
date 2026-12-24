// @vitest-environment happy-dom
import { emptyResult, type RunRequest, type RunResult, runCpp } from "@cp/code-runner";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadLesson } from "@/lib/curriculum";
import { toClientLesson } from "./types";
import { Workbench } from "./Workbench";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const store = vi.hoisted(() => ({
  loadDraft: vi.fn(async () => undefined),
  saveDraft: vi.fn(async (_key: string, _code: string, _stdin: string) => {}),
}));
const runner = vi.hoisted(() => ({
  run: vi.fn<(request: RunRequest, signal?: AbortSignal) => Promise<RunResult>>(),
}));
const clang = vi.hoisted(() => ({
  run: vi.fn<(request: RunRequest) => Promise<RunResult>>(),
  factory: vi.fn<(onProgress?: (done: number, total: number) => void) => void>(),
}));
vi.mock("@/lib/db", () => ({ learnerStore: () => store }));
vi.mock("@/lib/runner", () => ({
  browserRunner: () => runner,
  clangRunner: (onProgress?: (done: number, total: number) => void) => {
    clang.factory(onProgress);
    return clang;
  },
}));
// A plain textarea stands in for CodeMirror: these tests are about when edits and runs happen.
vi.mock("./CodeEditor", () => ({
  CodeEditor: (props: {
    initialCode: string;
    onChange: (code: string) => void;
    activeLine?: number | null;
  }) => (
    <textarea
      aria-label="code"
      data-line={props.activeLine ?? "none"}
      defaultValue={props.initialCode}
      onChange={(e) => props.onChange(e.target.value)}
    />
  ),
}));

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

async function mount(track: string, module: string) {
  const { lesson, starterCode } = loadLesson("c-cpp", track, module);
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root?.render(
      <Workbench
        lessonKey={`c-cpp/${track}/${module}`}
        lesson={toClientLesson(lesson)}
        starterCode={starterCode}
        onCodeChange={() => {}}
        onResult={() => {}}
        onChecked={() => {}}
        focusPin={null}
      />,
    ),
  );
  return host;
}

function type(host: HTMLElement, text: string) {
  const input = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="code"]');
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(input, text);
    input?.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const button = (host: HTMLElement, label: RegExp) =>
  [...host.querySelectorAll("button")].find((b) => label.test(b.textContent ?? "")) as HTMLButtonElement;

describe("<Workbench /> draft flush (W4-01)", () => {
  it("writes an edit made inside the 400 ms debounce when the lesson unmounts", async () => {
    const host = await mount("university-c", "stage-00-binary-ascii-stdio");
    type(host, "int main(void) { return 1; }");
    expect(store.saveDraft).not.toHaveBeenCalled();
    act(() => root?.unmount());
    root = null;
    expect(store.saveDraft).toHaveBeenCalledExactlyOnceWith(
      "c-cpp/university-c/stage-00-binary-ascii-stdio",
      "int main(void) { return 1; }",
      expect.any(String),
    );
  });

  it("writes it on pagehide, and only once when nothing changed since", async () => {
    const host = await mount("university-c", "stage-00-binary-ascii-stdio");
    type(host, "int main(void) { return 2; }");
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    act(() => root?.unmount());
    root = null;
    expect(store.saveDraft).toHaveBeenCalledOnce();
    expect(store.saveDraft.mock.calls[0]?.[1]).toBe("int main(void) { return 2; }");
  });
});

describe("<Workbench /> BTN1 during an in-flight run (W4-04)", () => {
  it("reruns once with the released state after a press and release that landed mid-run", async () => {
    let finish: (result: RunResult) => void = () => {};
    runner.run
      .mockImplementationOnce((request) => new Promise((resolve) => (finish = () => resolve(emptyResult(request)))))
      .mockImplementation(async (request) => emptyResult(request));
    const host = await mount("iot", "stage-02-operators-and-bitwise");

    await act(async () => button(host, /^รัน/).click());
    expect(runner.run).toHaveBeenCalledTimes(1);
    const btn1 = button(host, /^BTN1/);
    act(() => {
      btn1.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    });
    act(() => {
      btn1.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    });
    expect(runner.run).toHaveBeenCalledTimes(1);

    await act(async () => finish(emptyResult(runner.run.mock.calls[0]?.[0] as RunRequest)));
    expect(runner.run).toHaveBeenCalledTimes(2);
    expect(runner.run.mock.calls[1]?.[0].hardwareInputs?.pinLevels).toBeUndefined();
  });

  it("a press still held when the run ends reruns with GPIO 4 pulled LOW", async () => {
    let finish: () => void = () => {};
    runner.run
      .mockImplementationOnce((request) => new Promise((resolve) => (finish = () => resolve(emptyResult(request)))))
      .mockImplementation(async (request) => emptyResult(request));
    const host = await mount("iot", "stage-02-operators-and-bitwise");
    await act(async () => button(host, /^รัน/).click());
    act(() => {
      button(host, /^BTN1/).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    });
    await act(async () => finish());
    expect(runner.run).toHaveBeenCalledTimes(2);
    expect(runner.run.mock.calls[1]?.[0].hardwareInputs?.pinLevels).toEqual({ 4: "LOW" });
  });
});

describe("<Workbench /> Bench Tier 2 sensors (DR-W6-003)", () => {
  let batched = () => {};
  /** No shipped lesson uses Tier 2 before Wave 7, so an existing one is lifted to it. */
  async function mountTier2(lessonKey = "c-cpp/iot/tier2") {
    const { lesson, starterCode } = loadLesson("c-cpp", "iot", "stage-02-operators-and-bitwise");
    if (lesson.workbenchMode !== "code-and-circuit") throw new Error("not a circuit lesson");
    lesson.layers.guidedLab.benchTier = 2;
    const element = (key: string) => (
      // biome-ignore lint/a11y/noStaticElementInteractions: a double-click here runs `batched` in one React event
      <div data-batch onDoubleClick={() => batched()}>
        <Workbench
          lessonKey={key}
          lesson={toClientLesson(lesson)}
          starterCode={starterCode}
          onCodeChange={() => {}}
          onResult={() => {}}
          onChecked={() => {}}
          focusPin={null}
        />
      </div>
    );
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => root?.render(element(lessonKey)));
    return { host, switchTo: (key: string) => act(async () => root?.render(element(key))) };
  }
  function move(host: HTMLElement, gpio: number, value: number) {
    const input = host.querySelector<HTMLInputElement>(
      `input[type="range"][aria-label$="GPIO ${gpio}"]`,
    );
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
      input,
      String(value),
    );
    input?.dispatchEvent(new Event("input", { bubbles: true }));
  }
  const slide = (host: HTMLElement, gpio: number, value: number) =>
    act(async () => move(host, gpio, value));
  const levels = (call: number) => runner.run.mock.calls[call]?.[0].hardwareInputs?.analogLevels;

  it("sends the slider levels with a run, and none on a Tier 1 lesson", async () => {
    runner.run.mockImplementation(async (request) => emptyResult(request));
    const { host } = await mountTier2();
    await act(async () => button(host, /^รัน/).click());
    expect(levels(0)).toEqual({ 34: 2048, 35: 2048 });
    await slide(host, 34, 4095);
    expect(levels(1)).toEqual({ 34: 4095, 35: 2048 });
    expect(host.textContent).toContain("4095 จาก 4095 · 3.30 V");
    act(() => root?.unmount());
    const tier1 = await mount("iot", "stage-02-operators-and-bitwise");
    await act(async () => button(tier1, /^รัน/).click());
    expect(levels(2)).toBeUndefined();
    expect(tier1.querySelector('input[type="range"]')).toBeNull();
  });

  it("queues moves made mid-run and reruns once with the last value and the held button", async () => {
    let finish: () => void = () => {};
    runner.run
      .mockImplementationOnce(
        (request) => new Promise((resolve) => (finish = () => resolve(emptyResult(request)))),
      )
      .mockImplementation(async (request) => emptyResult(request));
    const { host } = await mountTier2();
    await act(async () => button(host, /^รัน/).click());
    await slide(host, 34, 100);
    await slide(host, 35, 200);
    await slide(host, 34, 300);
    act(() => {
      button(host, /^BTN1/).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    });
    expect(runner.run).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(runner.run).toHaveBeenCalledTimes(2);
    expect(runner.run.mock.calls[1]?.[0].hardwareInputs).toMatchObject({
      analogLevels: { 34: 300, 35: 200 },
      pinLevels: { 4: "LOW" },
    });
  });

  it("drops a queued move when the learner leaves the lesson", async () => {
    let finish: () => void = () => {};
    runner.run.mockImplementation(
      (request) => new Promise((resolve) => (finish = () => resolve(emptyResult(request)))),
    );
    const { host, switchTo } = await mountTier2();
    await act(async () => button(host, /^รัน/).click());
    await slide(host, 34, 100);
    await switchTo("c-cpp/iot/other");
    await act(async () => finish());
    expect(runner.run).toHaveBeenCalledTimes(1);
    await act(async () => button(host, /^รัน/).click());
    await act(async () => finish());
    expect(runner.run).toHaveBeenCalledTimes(2);
  });

  it("keeps both sliders when two moves land before the next render", async () => {
    let finish: () => void = () => {};
    runner.run
      .mockImplementationOnce(
        (request) =>
          new Promise((resolve) => {
            finish = () => resolve(emptyResult(request));
          }),
      )
      .mockImplementation(async (request) => emptyResult(request));
    const { host } = await mountTier2();
    await act(async () => button(host, /^รัน/).click());
    // React batches everything inside one of its events, so the second move sees the first render's `analog`.
    batched = () => {
      move(host, 34, 100);
      move(host, 35, 200);
    };
    await act(async () =>
      host.querySelector("[data-batch]")?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })),
    );
    await act(async () => finish());
    expect(levels(1)).toEqual({ 34: 100, 35: 200 });
  });

  it("starts every lesson from its own sensor levels, never the last lesson's", async () => {
    runner.run.mockImplementation(async (request) => emptyResult(request));
    const { host, switchTo } = await mountTier2();
    await slide(host, 34, 4000);
    expect(levels(0)).toEqual({ 34: 4000, 35: 2048 });
    await switchTo("c-cpp/iot/other");
    expect(host.textContent).not.toContain("4000 จาก 4095");
    await act(async () => button(host, /^รัน/).click());
    expect(levels(1)).toEqual({ 34: 2048, 35: 2048 });
  });

  it("does not rerun code that failed to compile while a slider is dragged", async () => {
    runner.run.mockImplementation(async (request) => ({
      ...emptyResult(request),
      diagnostics: [{ severity: "error", code: "x", message: "x", line: 1, column: 1 }],
    }));
    const { host } = await mountTier2();
    await act(async () => button(host, /^รัน/).click());
    await slide(host, 34, 1);
    await slide(host, 34, 2);
    expect(runner.run).toHaveBeenCalledTimes(1);
  });
});

describe("<Workbench /> NU 303203 Compat and the opt-in Clang engine (Wave 5)", () => {
  const C_LESSON = ["university-c", "stage-00-binary-ascii-stdio"] as const;
  const control = (host: HTMLElement, label: RegExp) =>
    [...host.querySelectorAll("label")].find((l) => label.test(l.textContent ?? ""))?.querySelector("input") as HTMLInputElement;

  it("runs on the Tier A tracer in strict mode by default, and sends compatMode once toggled", async () => {
    runner.run.mockImplementation(async (request) => emptyResult(request));
    const host = await mount(...C_LESSON);
    await act(async () => button(host, /^รัน/).click());
    expect(runner.run.mock.calls[0]?.[0].compatMode).toBeUndefined();

    const compat = control(host, /สมุดแล็บ NU 303203/);
    expect(compat.type).toBe("checkbox");
    act(() => compat.click());
    await act(async () => button(host, /^รัน/).click());
    expect(runner.run.mock.calls[1]?.[0]).toMatchObject({ executionProfile: "standard-c", compatMode: "nu-303203" });
    expect(clang.factory).not.toHaveBeenCalled();
  });

  it("creates the Clang runner only when a run starts, shows download progress, and keeps checks on strict Tier A", async () => {
    let progress: ((done: number, total: number) => void) | undefined;
    let finish: (result: RunResult) => void = () => {};
    clang.factory.mockImplementation((onProgress) => {
      progress = onProgress;
    });
    clang.run.mockImplementation((request) => new Promise((resolve) => (finish = () => resolve({ ...emptyResult(request), exitCode: 100 }))));
    runner.run.mockImplementation(async (request) => emptyResult(request));
    const host = await mount(...C_LESSON);
    act(() => control(host, /Clang WASM/).click());
    act(() => control(host, /สมุดแล็บ NU 303203/).click());
    expect(clang.factory).not.toHaveBeenCalled();

    await act(async () => button(host, /^รัน/).click());
    expect(clang.factory).toHaveBeenCalledOnce();
    expect(clang.run.mock.calls[0]?.[0].compatMode).toBe("nu-303203");
    act(() => progress?.(52_073_028, 104_146_055));
    expect(host.querySelector('[role="status"]')?.textContent).toContain("กำลังโหลดคอมไพเลอร์ 50%");
    await act(async () => finish(emptyResult(clang.run.mock.calls[0]?.[0] as RunRequest)));
    expect(host.textContent).toContain("โปรแกรมจบด้วย exit code 100");
    expect(host.querySelector('[role="status"]')?.textContent).toContain("clang 22");

    await act(async () => button(host, /^ตรวจชุดทดสอบ/).click());
    expect(clang.run).toHaveBeenCalledOnce();
    expect(runner.run).toHaveBeenCalled();
    for (const [request] of runner.run.mock.calls) expect(request.compatMode).toBeUndefined();
  });

  it("shows neither control on a code-and-circuit lesson", async () => {
    const host = await mount("iot", "stage-02-operators-and-bitwise");
    expect(control(host, /สมุดแล็บ NU 303203/)).toBeUndefined();
    expect(control(host, /Clang WASM/)).toBeUndefined();
  });
});

describe("<Workbench /> DR-W5-007 run lifecycle and honest status", () => {
  const C_LESSON = ["university-c", "stage-00-binary-ascii-stdio"] as const;
  const control = (host: HTMLElement, label: RegExp) =>
    [...host.querySelectorAll("label")].find((l) => label.test(l.textContent ?? ""))?.querySelector("input") as HTMLInputElement;
  const status = (host: HTMLElement) => host.querySelector('[role="status"]')?.textContent ?? "";

  it("W5-16: switching lessons mid-run aborts the worker and drops its late result", async () => {
    let signal: AbortSignal | undefined;
    let finish: () => void = () => {};
    runner.run.mockImplementationOnce(
      (request, s) =>
        new Promise((resolve) => {
          signal = s;
          finish = () => resolve({ ...emptyResult(request), stdout: "STALE-OUTPUT" });
        }),
    );
    const host = await mount(...C_LESSON);
    await act(async () => button(host, /^รัน/).click());
    expect(signal?.aborted).toBe(false);

    const next = loadLesson("c-cpp", "university-c", "stage-01-types-memory-buffer");
    await act(async () =>
      root?.render(
        <Workbench
          lessonKey="c-cpp/university-c/stage-01-types-memory-buffer"
          lesson={toClientLesson(next.lesson)}
          starterCode={next.starterCode}
          onCodeChange={() => {}}
          onResult={() => {}}
          onChecked={() => {}}
          focusPin={null}
        />,
      ),
    );
    expect(signal?.aborted).toBe(true);
    await act(async () => finish());
    expect(host.textContent).not.toContain("STALE-OUTPUT");
    expect(button(host, /^รัน/).disabled).toBe(false);
  });

  it("W5-17: an unknown or odd download size never shows NaN% or more than 100%", async () => {
    let progress: ((done: number, total: number) => void) | undefined;
    clang.factory.mockImplementation((onProgress) => {
      progress = onProgress;
    });
    clang.run.mockImplementation(() => new Promise(() => {}));
    const host = await mount(...C_LESSON);
    act(() => control(host, /Clang WASM/).click());
    await act(async () => button(host, /^รัน/).click());
    act(() => progress?.(512, 0));
    expect(status(host)).toBe("กำลังโหลดคอมไพเลอร์ (ครั้งแรกราว 104 MB)");
    act(() => progress?.(300, 100));
    expect(status(host)).toBe("กำลังโหลดคอมไพเลอร์ 100% (ครั้งแรกราว 104 MB)");
    act(() => progress?.(Number.NaN, 100));
    expect(status(host)).not.toMatch(/NaN|Infinity/);
  });

  it("W5-18: a Clang result keeps its own honest note after the learner switches engines", async () => {
    clang.run.mockImplementation(async (request) => ({ ...emptyResult(request), exitCode: 0 }));
    const host = await mount(...C_LESSON);
    act(() => control(host, /Clang WASM/).click());
    await act(async () => button(host, /^รัน/).click());
    const note = "ผลรอบนี้มาจากคอมไพเลอร์ Clang WASM";
    expect(host.textContent).toContain(note);
    expect(host.textContent).not.toContain("โปรแกรมยังไม่ได้อ่านจาก stdin");
    act(() => control(host, /Tier A/).click());
    expect(host.textContent).toContain(note);
    expect(host.textContent).not.toContain("เหลือในบัฟเฟอร์");
  });
});

describe("<Workbench /> step debugger line", () => {
  /** A trace that visits `lines` in order, one step each. */
  const traced = (request: RunRequest, ...lines: number[]): RunResult => ({
    ...emptyResult(request),
    steps: lines.map((line, index) => ({
      index,
      line,
      event: "statement",
      function: "main",
      depth: 1,
      clockMs: 0,
    })),
    memorySnapshots: lines.map((line, step) => ({
      step,
      callStack: [{ function: "main", line, locals: [] }],
      globals: [],
    })),
  });
  const line = (host: HTMLElement) =>
    host.querySelector<HTMLElement>('textarea[aria-label="code"]')?.dataset.line;
  const press = (host: HTMLElement, label: RegExp) =>
    act(async () => button(host, label).click());

  it.each([
    ["university-c", "stage-00-binary-ascii-stdio", /^หน่วยความจำ$/, /^คอนโซล$/],
    ["iot", "stage-02-operators-and-bitwise", /^หน่วยความจำและบิต$/, /^บอร์ด ESP32$/],
  ])("on %s follows the stepper only while its memory tab is open", async (track, module, memory, other) => {
    runner.run.mockImplementation(async (request) => traced(request, 3, 5));
    const host = await mount(track, module);
    await press(host, /^รัน/);
    expect(line(host)).toBe("none");
    await press(host, memory);
    expect(line(host)).toBe("3");
    await press(host, /^ถัดไป$/);
    expect(line(host)).toBe("5");
    await press(host, other);
    expect(line(host)).toBe("none");
    await press(host, memory);
    expect(line(host)).toBe("5");
  });

  it("clears on an edit, and never marks a line of code the trace did not run", async () => {
    runner.run.mockImplementation(async (request) => traced(request, 3, 5, 6));
    const host = await mount("university-c", "stage-00-binary-ascii-stdio");
    type(host, "int main(void) { return 1; }");
    await press(host, /^รัน/);
    await press(host, /^หน่วยความจำ$/);
    expect(line(host)).toBe("3");
    type(host, "// one line more\nint main(void) { return 1; }");
    expect(line(host)).toBe("none");
    await press(host, /^ถัดไป$/);
    expect(line(host)).toBe("none");
    // Undoing the edit makes the trace true again.
    type(host, "int main(void) { return 1; }");
    await press(host, /^ถัดไป$/);
    expect(line(host)).toBe("6");
  });

  it("clears when a run starts and marks the new trace even if it opens on the same line", async () => {
    let finish: () => void = () => {};
    runner.run
      .mockImplementationOnce(async (request) => traced(request, 3, 5))
      .mockImplementationOnce(
        (request) =>
          new Promise((resolve) => {
            finish = () => resolve(traced(request, 3, 5));
          }),
      );
    const host = await mount("university-c", "stage-00-binary-ascii-stdio");
    await press(host, /^รัน/);
    await press(host, /^หน่วยความจำ$/);
    expect(line(host)).toBe("3");
    await press(host, /^รัน/);
    expect(line(host)).toBe("none");
    await act(async () => finish());
    expect(line(host)).toBe("3");
  });

  it("clears when the lesson changes", async () => {
    runner.run.mockImplementation(async (request) => traced(request, 3));
    const host = await mount("university-c", "stage-00-binary-ascii-stdio");
    await press(host, /^รัน/);
    await press(host, /^หน่วยความจำ$/);
    expect(line(host)).toBe("3");
    const next = loadLesson("c-cpp", "university-c", "stage-01-types-memory-buffer");
    await act(async () =>
      root?.render(
        <Workbench
          lessonKey="c-cpp/university-c/stage-01-types-memory-buffer"
          lesson={toClientLesson(next.lesson)}
          starterCode={next.starterCode}
          onCodeChange={() => {}}
          onResult={() => {}}
          onChecked={() => {}}
          focusPin={null}
        />,
      ),
    );
    expect(line(host)).toBe("none");
  });
});

describe("<Workbench /> editor keyboard hint (DR-W9-001)", () => {
  it.each([
    ["university-c", "stage-00-binary-ascii-stdio"],
    ["iot", "stage-00-silicon-and-binary"],
  ])("%s says how to indent and how to leave the editor, right under it", async (track, module) => {
    const host = await mount(track, module);
    const editor = host.querySelector('textarea[aria-label="code"]');
    expect(editor?.parentElement?.nextElementSibling?.textContent).toBe(
      "Tab / Shift+Tab ย่อหน้า · Esc แล้ว Tab ออกจากช่องโค้ด",
    );
  });
});

describe("<Workbench /> execution flow (DR-W10-001)", () => {
  it.each([
    ["university-c", "stage-06-linked-list-stack-queue", ["คอนโซล", "หน่วยความจำ", "ผลตรวจ"], 1],
    [
      "iot",
      "stage-05-isr-relay-motor",
      ["บอร์ด ESP32", "หน่วยความจำและบิต", "Serial และผลตรวจ", "บอร์ดจริง (E1)"],
      1,
    ],
  ])("%s %s keeps its tabs, and a timeline click marks that line in the editor", async (track, module, labels, memory) => {
    runner.run.mockImplementation(async (request) => runCpp(request));
    const host = await mount(track, module);
    const tabs = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    expect(tabs.map((tab) => tab.textContent)).toEqual(labels);
    await act(async () => button(host, /^รัน/).click());
    act(() => tabs[memory]?.click());
    const node = [...host.querySelectorAll<HTMLButtonElement>("ol button[data-kind]")][3];
    act(() => node?.click());
    const line = /บรรทัด (\d+)/.exec(node?.textContent ?? "")?.[1];
    expect(host.querySelector('textarea[aria-label="code"]')?.getAttribute("data-line")).toBe(line);
    expect(host.textContent).toContain("ขั้น 4/");
  });
});
