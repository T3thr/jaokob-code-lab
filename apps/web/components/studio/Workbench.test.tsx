// @vitest-environment happy-dom
import { emptyResult, type RunRequest, type RunResult, runCpp } from "@cp/code-runner";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MasteryTier } from "@/components/tiers";
import { loadLesson } from "@/lib/curriculum";
import { DepthContext } from "./depth";
import type { TryRequest } from "./TryCode";
import { type ClientExercise, toClientLesson } from "./types";
import { Workbench, type WorkbenchProps } from "./Workbench";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const store = vi.hoisted(() => {
  type Row = { code: string; stdin: string; files?: Record<string, string>; updatedAt: number };
  type SandboxRow = Row & { id: string; mode: "standard-c" | "arduino-esp32"; compatMode?: "strict" | "nu-303203" };
  const tabs = new Map<string, Row>();
  const sandboxes = new Map<string, SandboxRow>();
  return {
    tabs,
    sandboxes,
    loadDraft: vi.fn(async (_key: string): Promise<Row | undefined> => undefined),
    saveDraft: vi.fn(async (_key: string, _code: string, _stdin: string, _files?: Record<string, string>) => {}),
    loadTabDraft: vi.fn(async (key: string) => tabs.get(key)),
    saveTabDraft: vi.fn(async (key: string, code: string, stdin: string, files?: Record<string, string>) => {
      tabs.set(key, { code, stdin, ...(files && { files }), updatedAt: 1 });
    }),
    loadSandbox: vi.fn(async (id: string) => sandboxes.get(id)),
    recordCodexUnlocks: vi.fn(async (entries: readonly { id: string }[]) => entries.map(({ id }) => id)),
    saveSandbox: vi.fn(async (id: string, row: Omit<SandboxRow, "id" | "updatedAt">) => {
      sandboxes.set(id, { ...row, id, updatedAt: 1 });
    }),
  };
});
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
  store.tabs.clear();
  store.sandboxes.clear();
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

describe("<Workbench /> Serial input (DR-W18-001)", () => {
  it("feeds a board run the text in the Serial field, saves it with the draft, and runs on Enter", async () => {
    runner.run.mockImplementation(async (request) => emptyResult(request));
    const { lesson, starterCode } = loadLesson("c-cpp", "iot", "stage-02-operators-and-bitwise");
    if (lesson.workbenchMode !== "code-and-circuit") throw new Error("not a circuit lesson");
    const [first] = lesson.layers.guidedLab.deterministicChecks;
    if (first) first.serialInput = "1";
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const rest = { onCodeChange: () => {}, onResult: () => {}, onChecked: () => {}, focusPin: null };
    await act(async () =>
      root?.render(<Workbench lessonKey="k" lesson={toClientLesson(lesson)} starterCode={starterCode} {...rest} />),
    );
    const field = host.querySelector<HTMLInputElement>('input[name="serial-input"]') as HTMLInputElement;
    expect(field.value).toBe("1");
    const sent = () => runner.run.mock.calls.map(([request]) => request.hardwareInputs?.serialInput);
    await act(async () => button(host, /^รัน/).click());
    const fill = (value: string) =>
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, value);
        field.dispatchEvent(new Event("input", { bubbles: true }));
      });
    fill("12");
    const enter = () =>
      act(async () => {
        field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      });
    await enter();
    fill("");
    await enter();
    expect(sent()).toEqual(["1", "12", undefined]);
    fill("5");
    act(() => root?.unmount());
    root = null;
    expect(store.saveDraft).toHaveBeenLastCalledWith("k", starterCode, "5");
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
    act(() => control(host, /^ตัวจำลองเร็ว$/).click());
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
    ["university-c", "stage-06-linked-list-stack-queue", ["คอนโซล", "หน่วยความจำ", "แผนผังการทำงาน", "ผลตรวจ"], 1],
    [
      "iot",
      "stage-05-isr-relay-motor",
      ["บอร์ด ESP32", "หน่วยความจำและบิต", "แผนผังการทำงาน", "Serial และผลตรวจ", "บอร์ดจริง (E1)"],
      1,
    ],
  ])("%s %s keeps its tabs, and a timeline click marks that line in the editor", async (track, module, labels, memory) => {
    runner.run.mockImplementation(async (request) => runCpp(request));
    const host = await mount(track, module);
    const tabs = [...host.querySelectorAll<HTMLButtonElement>('[aria-label="แผงโต๊ะทดลอง"] [role="tab"]')];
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

describe("<Workbench /> Codex credit (FR-P26-CDX-001)", () => {
  const LESSON = ["university-c", "stage-00-binary-ascii-stdio"] as const;
  const credited = () => store.recordCodexUnlocks.mock.calls.map(([entries]) => entries.map(({ id }) => id));
  const go = (host: HTMLElement) => act(async () => button(host, /^รัน/).click());

  it("credits what a clean run of the lesson used, each time, and nothing of a failed one", async () => {
    runner.run.mockImplementation(async (request) => runCpp(request));
    const host = await mount(...LESSON);
    type(host, "int main(void) { return 1 ? 2 : 3; }");
    await go(host);
    await go(host);
    const used = ["keywords:int", "keywords:void", "keywords:return", "operators:?:"];
    expect(credited()).toEqual([used, used]);
    expect(store.recordCodexUnlocks.mock.calls[0]?.[0][0]).toMatchObject({
      firstLessonKey: "c-cpp/university-c/stage-00-binary-ascii-stdio",
      firstSnippet: "int main(void) { return 1 ? 2 : 3; }",
    });
    type(host, "int main(void) { return missing; }");
    await go(host);
    expect(credited()).toHaveLength(2);
  });

  it("never credits the Sandbox", async () => {
    runner.run.mockImplementation(async (request) => runCpp(request));
    const host = await mount(...LESSON);
    await act(async () => button(host, /Sandbox/).click());
    const sandbox = [...host.querySelectorAll<HTMLElement>('[role="tabpanel"]')].find((p) => p.querySelector("fieldset legend")?.textContent === "โหมดของ Sandbox");
    await act(async () => button(sandbox as HTMLElement, /^รัน/).click());
    expect(runner.run).toHaveBeenCalledOnce();
    expect(store.recordCodexUnlocks).not.toHaveBeenCalled();
  });

  it("counts a press of BTN1 that reruns the same sketch only once", async () => {
    runner.run.mockImplementation(async (request) => runCpp(request));
    const host = await mount("iot", "stage-02-operators-and-bitwise");
    const send = (name: string) =>
      act(async () => void button(host, /^BTN1/).dispatchEvent(new PointerEvent(name, { bubbles: true })));
    await send("pointerdown");
    await send("pointerup");
    expect(runner.run.mock.calls.length).toBeGreaterThan(1);
    expect(store.recordCodexUnlocks).toHaveBeenCalledOnce();
    await go(host);
    expect(store.recordCodexUnlocks).toHaveBeenCalledTimes(2);
  });
});

describe("<Workbench /> live terminal (DR-W21-001)", () => {
  const ATM = ["nu-303203", "stage-01-lab01-stdio-atm"] as const;
  const ASK = '#include <stdio.h>\nint main(void) {\n  int x = 0;\n  printf("n? ");\n  scanf("%d", &x);\n  printf("got %d\\n", x);\n  return 0;\n}';
  const KEY = '#include <stdio.h>\n#include <conio.h>\nint main(void) {\n  printf("any key ");\n  getch();\n  return 0;\n}';
  const field = (host: HTMLElement) => host.querySelector<HTMLInputElement>('input[name="live-input"]');
  const screen = (host: HTMLElement) => host.querySelector('[data-slot="live-screen"]')?.textContent;
  const status = (host: HTMLElement) => host.querySelector('[data-slot="live-terminal"] [role="status"]')?.textContent;
  const press = (host: HTMLElement, label: RegExp) => act(async () => button(host, label).click());
  const pick = (host: HTMLElement, label: RegExp) =>
    act(async () =>
      [...host.querySelectorAll("label")].find((l) => label.test(l.textContent ?? ""))?.querySelector("input")?.click(),
    );
  const fill = (host: HTMLElement, value: string) =>
    act(async () => {
      const input = field(host);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
      input?.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const key = (host: HTMLElement, init: KeyboardEventInit) =>
    act(async () => {
      field(host)?.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
    });
  async function start(code: string) {
    runner.run.mockImplementation(async (request) => runCpp(request));
    const host = await mount(...ATM);
    type(host, code);
    await pick(host, /^โต้ตอบสด/);
    await press(host, /^รัน/);
    return host;
  }

  it("stays on the pre-filled box until the learner asks for the terminal", async () => {
    runner.run.mockImplementation(async (request) => runCpp(request));
    const host = await mount(...ATM);
    await press(host, /^รัน/);
    expect(runner.run.mock.calls[0]?.[0]).toMatchObject({ stdin: "2765\n" });
    expect(runner.run.mock.calls[0]?.[0].live).toBeUndefined();
    expect(field(host)).toBeNull();
  });

  it("puts the caret after the prompt, echoes the line, and credits only the finished run", async () => {
    const host = await start(ASK);
    expect(screen(host)).toBe("n? ");
    expect(document.activeElement).toBe(field(host));
    expect(status(host)).toContain("กด Enter");
    expect(store.recordCodexUnlocks).not.toHaveBeenCalled();
    await fill(host, "42");
    await key(host, { key: "Enter" });
    expect(screen(host)).toBe("n? 42\ngot 42\n");
    expect(host.textContent).toContain("โปรแกรมจบด้วย exit code 0");
    expect(field(host)).toBeNull();
    expect(document.activeElement).toBe(host.querySelector('[data-slot="live-terminal"]'));
    expect(store.recordCodexUnlocks).toHaveBeenCalledOnce();
  });

  it("hands getch() the next key at once, without echo; Escape goes to the program alone", async () => {
    const onWindow = vi.fn();
    window.addEventListener("keydown", onWindow);
    const host = await start(KEY);
    expect(status(host)).toContain("ไม่ต้องกด Enter");
    // Enter still held from the line before is not a new key, and Tab stays free to leave.
    await key(host, { key: "Enter", repeat: true });
    await key(host, { key: "Tab" });
    expect(field(host)).not.toBeNull();
    onWindow.mockClear();
    await key(host, { key: "Escape" });
    window.removeEventListener("keydown", onWindow);
    expect(onWindow).not.toHaveBeenCalled();
    expect(field(host)).toBeNull();
    expect(screen(host)).toBe("any key ");
    await press(host, /^รัน/);
    await fill(host, "q");
    expect(screen(host)).toBe("any key ");
    expect(runner.run.mock.lastCall?.[0].live).toEqual({ keys: "q", eof: false });
  });

  it("sends EOF from the button or Ctrl+D, with a half-typed line in front of it", async () => {
    const host = await start(ASK);
    await press(host, /^ส่ง EOF$/);
    expect(screen(host)).toBe("n? got 0\n");
    await press(host, /^รัน/);
    await fill(host, "8");
    await key(host, { key: "d", code: "KeyD", ctrlKey: true });
    expect(screen(host)).toBe("n? 8got 8\n");
  });

  it("stops from the button or Ctrl+C: output stays, no error, no credit, and the bench is free again", async () => {
    const host = await start(ASK);
    await press(host, /^หยุดโปรแกรม$/);
    expect(screen(host)).toBe("n? ");
    expect(status(host)).toContain("หยุดโปรแกรมแล้ว");
    expect(host.querySelector('[aria-label="ข้อความจากตัวแปลภาษา"]')).toBeNull();
    expect(button(host, /^รัน/).disabled).toBe(false);
    await press(host, /^รัน/);
    await key(host, { key: "c", code: "KeyC", ctrlKey: true });
    expect(field(host)).toBeNull();
    expect(store.recordCodexUnlocks).not.toHaveBeenCalled();
  });

  it("feeds pasted lines one by one, and never mixes old lines into a later batch run", async () => {
    const host = await start(ASK.replace('printf("got', 'scanf("%d", &x);\n  printf("got'));
    const paste = Object.assign(new Event("paste", { bubbles: true, cancelable: true }), {
      clipboardData: { getData: () => "1\r\n2\r\n" },
    });
    await act(async () => void field(host)?.dispatchEvent(paste));
    expect(screen(host)).toBe("n? 1\n2\ngot 2\n");
    await pick(host, /^ป้อนล่วงหน้า/);
    await press(host, /^รัน/);
    await pick(host, /^โต้ตอบสด/);
    expect(screen(host)).toBe("n? got 2765\n");
  });

  it("drops a waiting program when the learner leaves the lesson", async () => {
    const host = await start(ASK);
    const signal = runner.run.mock.lastCall?.[1];
    act(() => root?.unmount());
    root = null;
    expect(signal?.aborted).toBe(true);
    expect(host.textContent).toBe("");
  });

  it("offers batch input alone while Clang is the engine", async () => {
    const host = await mount(...ATM);
    await pick(host, /^โต้ตอบสด/);
    await pick(host, /Clang WASM/);
    const radio = (label: RegExp) =>
      [...host.querySelectorAll("label")].find((l) => label.test(l.textContent ?? ""))?.querySelector("input");
    expect(radio(/^โต้ตอบสด/)).toMatchObject({ checked: false, disabled: true });
    expect(radio(/^ป้อนล่วงหน้า/)?.checked).toBe(true);
    expect(host.querySelector('[data-slot="live-terminal"]')).toBeNull();
  });
});

describe("<Workbench /> flowchart tab (FR-P26-FLOW-001)", () => {
  it("shares its step with the memory view and the editor's marked line", async () => {
    runner.run.mockImplementation(async (request) => runCpp(request));
    const host = await mount("university-c", "stage-00-binary-ascii-stdio");
    type(host, "int main(void) {\n  int x = 1;\n  x = 2;\n  return x;\n}");
    await act(async () => button(host, /^รัน/).click());
    act(() => button(host, /^แผนผังการทำงาน$/).click());
    const line = () => host.querySelector('textarea[aria-label="code"]')?.getAttribute("data-line");
    // Nothing is marked before the learner points at something.
    expect(line()).toBe("none");
    await act(async () => new Promise((resolve) => setTimeout(resolve, 350)));
    act(() => host.querySelector<HTMLButtonElement>('button[data-node][aria-label^="บรรทัด 3 "]')?.click());
    expect(line()).toBe("3");
    expect(host.querySelector('dd[data-slot="locals"]')?.textContent).toContain("x = 1");
    act(() => button(host, /^หน่วยความจำ$/).click());
    expect(host.textContent).toContain("ขั้น 2/");
  });
});

describe("<Workbench /> tabs, exercises and the Sandbox (FR-P26-WB-001)", () => {
  const C_LESSON = ["university-c", "stage-00-binary-ascii-stdio"] as const;
  const KEY = "c-cpp/university-c/stage-00-binary-ascii-stdio";
  const check = (id: string, expectedStdout: string, minTier?: MasteryTier) => ({
    id,
    descriptionTh: id,
    allowedEvidenceTiers: ["E3" as const],
    stdin: "9",
    expectedStdout,
    minTier,
  });
  const EXERCISES: ClientExercise[] = [
    { id: "show", kind: "example", titleTh: "ดูก่อน", minTier: 1, starterCode: "// show" },
    {
      id: "fix",
      kind: "drill",
      titleTh: "แก้เอง",
      minTier: 1,
      starterCode: "// fix",
      stdin: "7",
      deterministicChecks: [check("core", "ok"), check("edge", "ok", 2)],
    },
    {
      id: "manual",
      kind: "nu-lab",
      titleTh: "จากคู่มือ",
      minTier: 2,
      starterCode: "// manual",
      deterministicChecks: [check("lab", "ok")],
    },
  ];
  const calls = { onCodeChange: vi.fn(), onShow: vi.fn(), onResult: vi.fn(), onChecked: vi.fn() };

  async function open(track: string = C_LESSON[0], module: string = C_LESSON[1], exercises = EXERCISES) {
    const { lesson, starterCode } = loadLesson("c-cpp", track, module);
    const client = { ...toClientLesson(lesson), exercises };
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const render = (tier: MasteryTier = 1, over: Partial<WorkbenchProps> = {}) =>
      act(async () =>
        root?.render(
          <DepthContext value={tier}>
            <Workbench
              lessonKey={`c-cpp/${track}/${module}`}
              lesson={client}
              starterCode={starterCode}
              {...calls}
              focusPin={null}
              {...over}
            />
          </DepthContext>,
        ),
      );
    await render();
    return { host, render, starterCode };
  }
  const taskTabs = (host: HTMLElement) => [
    ...host.querySelectorAll<HTMLButtonElement>('[aria-label="แท็บงานบนโต๊ะทดลอง"] [role="tab"]'),
  ];
  const labels = (host: HTMLElement) => taskTabs(host).map((tab) => tab.textContent);
  const press = (target: HTMLElement | undefined) => act(async () => target?.click());
  const go = (host: HTMLElement, label: string) => press(taskTabs(host).find((tab) => tab.textContent === label));
  /** The panel on screen; the ones opened before stay mounted behind it. */
  const panel = (host: HTMLElement) =>
    host.querySelector<HTMLElement>("#workbench > [role=tabpanel]:not([hidden])") as HTMLElement;
  const code = (host: HTMLElement) =>
    panel(host).querySelector<HTMLTextAreaElement>('textarea[aria-label="code"]')?.value;
  const write = (host: HTMLElement, text: string) => type(panel(host), text);
  const choose = (host: HTMLElement, label: RegExp) =>
    press([...panel(host).querySelectorAll("label")].find((l) => label.test(l.textContent ?? ""))?.querySelector("input") ?? undefined);

  it("shows the lab, the exercises of this depth, and the Sandbox last", async () => {
    const { host, render } = await open();
    expect(labels(host)).toEqual(["โจทย์หลัก", "ตัวอย่าง 1", "แบบฝึก 1", "ทดลองอิสระ (Sandbox)"]);
    await render(2);
    expect(labels(host)).toEqual(["โจทย์หลัก", "ตัวอย่าง 1", "แบบฝึก 1", "แบบฝึก 2", "ทดลองอิสระ (Sandbox)"]);
    // The depth that showed the open tab goes away: the lab comes back, never a blank bench.
    await go(host, "แบบฝึก 2");
    await render(1);
    expect(taskTabs(host).find((tab) => tab.ariaSelected === "true" || tab.getAttribute("aria-selected") === "true")?.textContent).toBe("โจทย์หลัก");
    expect(panel(host).querySelector("textarea")).not.toBeNull();
  });

  it("moves with the arrows, Home and End, one tab stop at a time", async () => {
    const { host } = await open();
    const key = async (name: string) => {
      await act(async () => document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true })));
      const stops = taskTabs(host).filter((tab) => tab.tabIndex === 0);
      expect(stops).toEqual([document.activeElement]);
      return stops[0]?.textContent;
    };
    taskTabs(host)[0]?.focus();
    expect(await key("ArrowRight")).toBe("ตัวอย่าง 1");
    expect(await key("End")).toBe("ทดลองอิสระ (Sandbox)");
    expect(await key("ArrowRight")).toBe("โจทย์หลัก");
    expect(await key("ArrowLeft")).toBe("ทดลองอิสระ (Sandbox)");
    expect(await key("Home")).toBe("โจทย์หลัก");
  });

  it("keeps each tab's code apart, saves it under <lessonKey>::<exerciseId>, and reports the tab on screen", async () => {
    const { host, starterCode } = await open();
    await go(host, "แบบฝึก 1");
    expect(code(host)).toBe("// fix");
    write(host, "// mine");
    expect(calls.onCodeChange).toHaveBeenLastCalledWith("// mine");
    await go(host, "โจทย์หลัก");
    expect(code(host)).toBe(starterCode);
    expect(calls.onCodeChange).toHaveBeenLastCalledWith(starterCode);
    act(() => root?.unmount());
    expect(store.tabs.get(`${KEY}::fix`)).toMatchObject({ code: "// mine", stdin: "7" });
    expect(store.saveDraft).not.toHaveBeenCalled();
    const again = await open();
    await go(again.host, "แบบฝึก 1");
    expect(code(again.host)).toBe("// mine");
  });

  it("checks an exercise by its own cases, in the manual's dialect for a NU lab, and earns nothing for the lesson", async () => {
    runner.run.mockImplementation(async (request) => ({ ...emptyResult(request), stdout: "ok" }));
    const { host, render } = await open();
    await go(host, "แบบฝึก 1");
    await press(button(panel(host), /^ตรวจชุดทดสอบ/));
    expect(runner.run.mock.calls.map(([r]) => [r.sourceCode, r.stdin, r.compatMode])).toEqual([["// fix", "9", undefined]]);
    expect(panel(host).textContent).toContain("ผ่าน 1/1 กรณี · E3");
    expect(panel(host).textContent).toContain("โหมดนี้ตรวจ 1 จาก 2 กรณี");

    // A deeper mode adds the edge case, so the old verdict is withdrawn until it has run too.
    await render(2);
    expect(panel(host).textContent).not.toContain("ผ่าน 1/1");
    runner.run.mockClear();
    await choose(host, /NU 303203/);
    await press(button(panel(host), /^ตรวจชุดทดสอบ/));
    expect(runner.run.mock.calls.map(([r]) => r.compatMode)).toEqual(["nu-303203", "nu-303203"]);
    expect(panel(host).textContent).toContain("ผ่าน 2/2 กรณี · E3");

    runner.run.mockClear();
    await go(host, "แบบฝึก 2");
    await press(button(panel(host), /^ตรวจชุดทดสอบ/));
    expect(runner.run.mock.calls.map(([r]) => r.compatMode)).toEqual(["nu-303203"]);
    expect(calls.onChecked).not.toHaveBeenCalled();
    await go(host, "ตัวอย่าง 1");
    expect(button(panel(host), /^ตรวจชุดทดสอบ/)).toBeUndefined();
  });

  it("keeps a result while the learner looks at another tab, and drops nothing the lab earned", async () => {
    let finish: () => void = () => {};
    runner.run.mockImplementation(
      (request) => new Promise((resolve) => (finish = () => resolve({ ...emptyResult(request), stdout: "LATE" }))),
    );
    const { host } = await open();
    await press(button(panel(host), /^รัน/));
    await go(host, "ทดลองอิสระ (Sandbox)");
    await act(async () => finish());
    // The tutor must not read the lab's result as the Sandbox's.
    expect(calls.onResult).not.toHaveBeenCalled();
    await go(host, "โจทย์หลัก");
    expect(panel(host).textContent).toContain("LATE");
    expect(calls.onShow).toHaveBeenLastCalledWith(expect.objectContaining({ stdout: "LATE" }));
  });

  it("switches the Sandbox between Standard C and ESP32, with the compat dialect, and touches no lesson", async () => {
    runner.run.mockImplementation(async (request) => emptyResult(request));
    const { host } = await open();
    await go(host, "ทดลองอิสระ (Sandbox)");
    expect(code(host)).toContain("int main(void)");
    await choose(host, /^ESP32 \/ NodeMCU$/);
    expect(code(host)).toContain("void setup()");
    expect(panel(host).textContent).toContain("บอร์ด ESP32 จำลอง");
    await choose(host, /NU 303203 Compat/);
    await press(button(panel(host), /^รัน/));
    expect(runner.run.mock.calls[0]?.[0]).toMatchObject({ executionProfile: "arduino-esp32", compatMode: "nu-303203" });
    expect(calls.onResult).toHaveBeenLastCalledWith(expect.anything(), 2);
    expect(button(panel(host), /^ตรวจชุดทดสอบ/)).toBeUndefined();

    // The learner's own code stays put when the mode changes back.
    write(host, "// own sketch");
    await choose(host, /^Standard C$/);
    expect(code(host)).toBe("// own sketch");
    act(() => root?.unmount());
    expect(store.sandboxes.get("default")).toMatchObject({ mode: "standard-c", compatMode: "nu-303203", code: "// own sketch" });
    expect(store.saveDraft).not.toHaveBeenCalled();

    // Global: the other track opens the same Sandbox, in the mode it was left in.
    const other = await open("iot", "stage-02-operators-and-bitwise", []);
    expect(labels(other.host)).toEqual(["โจทย์หลัก", "ทดลองอิสระ (Sandbox)"]);
    await go(other.host, "ทดลองอิสระ (Sandbox)");
    expect(code(other.host)).toBe("// own sketch");
    expect(panel(other.host).textContent).not.toContain("บอร์ด ESP32 จำลอง");
  });

  it("never leaves the results without a panel when the depth takes the checks away", async () => {
    const deep: ClientExercise = {
      id: "deep",
      kind: "drill",
      titleTh: "กรณีขอบ",
      minTier: 1,
      starterCode: "// deep",
      deterministicChecks: [check("edge", "ok", 2)],
    };
    const { host, render } = await open(C_LESSON[0], C_LESSON[1], [deep]);
    await render(2);
    await go(host, "แบบฝึก 1");
    const results = () =>
      [...panel(host).querySelectorAll('[aria-label="แผงโต๊ะทดลอง"] [role="tab"][aria-selected="true"]')].map((tab) => tab.textContent);
    await press(button(panel(host), /^ผลตรวจ$/));
    expect(results()).toEqual(["ผลตรวจ"]);
    await render(1);
    expect(results()).toEqual(["คอนโซล"]);
  });

  it("does not save a draft the learner never wrote when only the compat switch moves", async () => {
    const { host } = await open();
    await choose(host, /NU 303203/);
    act(() => root?.unmount());
    root = null;
    expect(store.saveDraft).not.toHaveBeenCalled();
  });

  it("answers <TryCode />: opens the exercise even above this depth, else the Sandbox with the code", async () => {
    const { host, render } = await open();
    const ask = (tryRequest: TryRequest) => render(1, { tryRequest });
    await ask({ exerciseId: "manual" });
    expect(code(host)).toBe("// manual");
    expect(panel(host).textContent).toContain("ระดับลงลึก");

    await go(host, "ทดลองอิสระ (Sandbox)");
    write(host, "// my experiment");
    await go(host, "โจทย์หลัก");
    await ask({ exerciseId: "nowhere", code: "// from the lesson" });
    expect(code(host)).toBe("// from the lesson");
    // What was there is one press away, also after a reload.
    expect(store.sandboxes.get("default~kept")?.code).toBe("// my experiment");
    await press(button(panel(host), /^เอาโค้ดเดิมกลับมา/));
    expect(code(host)).toBe("// my experiment");
    await render(1);
    expect(code(host)).toBe("// my experiment");
  });

  it("sends a focused pin to the lesson's board when the Sandbox on screen has none", async () => {
    const { host, render } = await open("iot", "stage-02-operators-and-bitwise", []);
    await go(host, "ทดลองอิสระ (Sandbox)");
    await choose(host, /^Standard C$/);
    await render(1, { focusPin: { gpio: 26, nonce: 1 } });
    expect(panel(host).textContent).toContain("ตรวจขา GPIO 26 บนโต๊ะทดลอง");
    expect(panel(host).textContent).toContain("ตรวจชุดทดสอบ");
  });

  it("มืออาชีพ starts from an empty file without losing the draft, and only when pressed", async () => {
    store.loadDraft.mockResolvedValueOnce({ code: "// my draft", stdin: "", updatedAt: 1 });
    const { host, render, starterCode } = await open();
    expect(button(host, /^เริ่มจากไฟล์ว่าง/)).toBeUndefined();
    expect(host.querySelector('[data-slot="evidence"]')).toBeNull();
    // The compiler choice comes out of the folded settings, and still loads nothing.
    const clangFolded = () =>
      Boolean([...host.querySelectorAll("label")].find((l) => /Clang WASM/.test(l.textContent ?? ""))?.closest("details"));
    expect(clangFolded()).toBe(true);
    await render(2);
    expect(host.querySelector('[data-slot="evidence"]')?.textContent).toContain("E3");
    await render(3);
    expect(clangFolded()).toBe(false);
    expect(clang.factory).not.toHaveBeenCalled();
    expect(code(host)).toBe("// my draft");
    expect(store.saveDraft).not.toHaveBeenCalled();

    await press(button(host, /^เริ่มจากไฟล์ว่าง/));
    expect(code(host)).toBe("");
    expect(store.saveDraft).toHaveBeenLastCalledWith(KEY, "", expect.any(String));
    // Going on to the starter does not overwrite what was set aside.
    await press(button(host, /^คืนโค้ดตั้งต้น/));
    expect(code(host)).toBe(starterCode);
    await press(button(host, /^เอาโค้ดเดิมกลับมา/));
    expect(code(host)).toBe("// my draft");
    expect(store.saveDraft).toHaveBeenLastCalledWith(KEY, "// my draft", expect.any(String));
    expect(button(host, /^เอาโค้ดเดิมกลับมา/)).toBeUndefined();
  });
});

describe("<Workbench /> multi-file tabs & LiveTerminal label fix (Wave 22)", () => {
  it("renders zero file tabs for single-file lessons and shows APG tabs when task.files exist", async () => {
    const single = await mount("university-c", "stage-00-binary-ascii-stdio");
    expect(single.querySelector('[role="tablist"][aria-label="ไฟล์ในโปรเจกต์"]')).toBeNull();
    act(() => root?.unmount());
    root = null;

    const { lesson, starterCode } = loadLesson("c-cpp", "iot", "stage-00-silicon-and-binary");
    const client = toClientLesson(lesson);
    const multi = {
      ...client,
      layers: {
        ...client.layers,
        guidedLab: {
          ...client.layers.guidedLab,
          files: { "secrets.h": '#define SECRET_SSID "LabWiFi"\n' },
        },
      },
    };
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () =>
      root?.render(
        <Workbench
          lessonKey="c-cpp/iot/multi"
          lesson={multi}
          starterCode={starterCode}
          onCodeChange={() => {}}
          onResult={() => {}}
          onChecked={() => {}}
          focusPin={null}
        />,
      ),
    );
    const fileTabs = host.querySelector('[role="tablist"][aria-label="ไฟล์ในโปรเจกต์"]') as HTMLElement;
    expect(fileTabs).not.toBeNull();
    const secretsTab = [...fileTabs.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      (b) => b.textContent === "secrets.h",
    ) as HTMLButtonElement;
    await act(async () => secretsTab.click());
    expect((host.querySelector('textarea[aria-label="code"]') as HTMLTextAreaElement).value).toContain("LabWiFi");
    type(host, '#define SECRET_SSID "Updated"\n');
    runner.run.mockImplementationOnce(async (req) => emptyResult(req));
    await act(async () => button(host, /^รัน/).click());
    expect(runner.run.mock.calls[0]?.[0].files).toEqual({
      "secrets.h": '#define SECRET_SSID "Updated"\n',
    });
  });

  it("omits htmlFor on LiveTerminal label while not running", async () => {
    const host = await mount("university-c", "stage-00-binary-ascii-stdio");
    const liveRadio = [...host.querySelectorAll("label")].find((l) => /โต้ตอบสด/.test(l.textContent ?? "")) as HTMLLabelElement;
    await act(async () => liveRadio.click());
    const terminalLabel = host.querySelector('[data-slot="live-terminal"] label');
    expect(terminalLabel?.getAttribute("for")).toBeNull();
  });

  it("restores companion files on คืนโค้ดตั้งต้น and brings learner edits back via เอาโค้ดเดิมกลับมา", async () => {
    const { lesson, starterCode } = loadLesson("c-cpp", "university-c", "stage-00-binary-ascii-stdio");
    const client = {
      ...toClientLesson(lesson),
      layers: {
        ...toClientLesson(lesson).layers,
        guidedLab: {
          ...toClientLesson(lesson).layers.guidedLab,
          files: { "helper.h": "#define LIMIT 10\n" },
        },
      },
    };
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () =>
      root?.render(
        <DepthContext value={3}>
          <Workbench
            lessonKey="c-cpp/university-c/multi-reset"
            lesson={client}
            starterCode={starterCode}
            onCodeChange={() => {}}
            onResult={() => {}}
            onChecked={() => {}}
            focusPin={null}
          />
        </DepthContext>,
      ),
    );
    const fileTabs = () => host.querySelector('[role="tablist"][aria-label="ไฟล์ในโปรเจกต์"]') as HTMLElement;
    const helperTab = () =>
      [...fileTabs().querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
        (b) => b.textContent === "helper.h",
      ) as HTMLButtonElement;
    const editorValue = () => (host.querySelector('textarea[aria-label="code"]') as HTMLTextAreaElement).value;

    await act(async () => helperTab().click());
    expect(editorValue()).toBe("#define LIMIT 10\n");
    type(host, "#define LIMIT 99\n");

    await act(async () => button(host, /^คืนโค้ดตั้งต้น/).click());
    expect(store.saveDraft).toHaveBeenLastCalledWith(
      "c-cpp/university-c/multi-reset",
      starterCode,
      expect.any(String),
      { "helper.h": "#define LIMIT 10\n" },
    );
    await act(async () => helperTab().click());
    expect(editorValue()).toBe("#define LIMIT 10\n");

    await act(async () => button(host, /^เอาโค้ดเดิมกลับมา/).click());
    await act(async () => helperTab().click());
    expect(editorValue()).toBe("#define LIMIT 99\n");
  });

  it("keeps FlowchartView debounce intact across unrelated re-renders of a multi-file lesson", async () => {
    vi.useFakeTimers();
    try {
      const { lesson, starterCode } = loadLesson("c-cpp", "university-c", "stage-00-binary-ascii-stdio");
      const client = {
        ...toClientLesson(lesson),
        layers: {
          ...toClientLesson(lesson).layers,
          guidedLab: {
            ...toClientLesson(lesson).layers.guidedLab,
            files: { "helper.h": "#define GREET 1\n" },
          },
        },
      };
      const host = document.createElement("div");
      document.body.append(host);
      root = createRoot(host);
      const renderWith = (tier: MasteryTier) =>
        act(async () =>
          root?.render(
            <DepthContext value={tier}>
              <Workbench
                lessonKey="c-cpp/university-c/multi-flow"
                lesson={client}
                starterCode={starterCode}
                onCodeChange={() => {}}
                onResult={() => {}}
                onChecked={() => {}}
                focusPin={null}
              />
            </DepthContext>,
          ),
        );
      await renderWith(1);
      await act(async () => button(host, /^แผนผังการทำงาน$/).click());
      type(host, '#include "helper.h"\nint main(void) {\n  int marker = GREET;\n  return marker;\n}\n');
      await act(async () => vi.advanceTimersByTime(200));
      // Unrelated re-render (depth change) must not pass a fresh files object and reset the 300 ms timer.
      await renderWith(2);
      await act(async () => vi.advanceTimersByTime(100));
      expect(host.querySelector('[data-slot="flowchart"] svg desc')?.textContent).toContain("int marker = GREET");
    } finally {
      vi.useRealTimers();
    }
  });

  it("forwards httpRequests from checks[0] into hardwareInputs when running in arduino-esp32 mode", async () => {
    const { lesson, starterCode } = loadLesson("c-cpp", "iot", "stage-02-operators-and-bitwise");
    if (lesson.workbenchMode !== "code-and-circuit") throw new Error("not a circuit lesson");
    const httpRequests = [{ method: "GET" as const, path: "/26/on", atMs: 0 }];
    const [first] = lesson.layers.guidedLab.deterministicChecks;
    if (first) first.httpRequests = httpRequests;
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () =>
      root?.render(
        <Workbench
          lessonKey="c-cpp/iot/http-forward"
          lesson={toClientLesson(lesson)}
          starterCode={starterCode}
          onCodeChange={() => {}}
          onResult={() => {}}
          onChecked={() => {}}
          focusPin={null}
        />,
      ),
    );
    runner.run.mockImplementationOnce(async (req) => emptyResult(req));
    await act(async () => button(host, /^รัน/).click());
    expect(runner.run.mock.calls[0]?.[0].hardwareInputs?.httpRequests).toEqual(httpRequests);
  });

  it("ignores Blynk mentions in comments when deciding whether to show Blynk controls (EC1)", async () => {
    const { lesson } = loadLesson("c-cpp", "nu-303203", "stage-09-lab08-thingspeak-cloud");
    const commented = "// unlike Blynk.begin()\n/* Blynk.virtualWrite(V0, 1); */\nvoid setup() {}\nvoid loop() {}\n";
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () =>
      root?.render(
        <Workbench
          lessonKey="c-cpp/nu-303203/ec1-comment"
          lesson={toClientLesson(lesson)}
          starterCode={commented}
          onCodeChange={() => {}}
          onResult={() => {}}
          onChecked={() => {}}
          focusPin={null}
        />,
      ),
    );
    const blynkPanel = () => host.querySelector('fieldset[aria-label="แผงจำลองคำสั่ง Blynk"]');
    expect(blynkPanel()).toBeNull();
    type(host, "#include <BlynkSimpleEsp32.h>\nvoid setup() {}\nvoid loop() {}\n");
    expect(blynkPanel()).not.toBeNull();
  });
});

describe("<Workbench /> Progressive De-Scaffolding, strictWarnings & exerciseTag (FR-P35-DESCAF-001)", () => {
  const errResult = (request: RunRequest): RunResult => ({
    ...emptyResult(request),
    diagnostics: [{ severity: "error", code: "undeclared", message: "undeclared identifier 'x'", line: 2, column: 3 }],
  });
  const chooseEngine = (host: HTMLElement, label: RegExp) =>
    act(async () =>
      [...host.querySelectorAll("label")].find((l) => label.test(l.textContent ?? ""))?.querySelector("input")?.click(),
    );

  it("Stage 0 (full): expands Thai Compiler Doctor under raw diagnostics with no production banner", async () => {
    runner.run.mockImplementationOnce(async (req) => errResult(req));
    const host = await mount("university-c", "stage-00-binary-ascii-stdio");
    expect(host.querySelector('[data-slot="production-banner"]')).toBeNull();
    await act(async () => button(host, /^รัน/).click());
    expect(host.querySelector('ul[aria-label="ข้อความจากตัวแปลภาษา"]')?.textContent).toContain("undeclared identifier 'x'");
    const doctor = host.querySelector('[data-slot="compiler-doctor"]');
    expect(doctor?.tagName).toBe("SECTION");
    expect(doctor?.getAttribute("data-band")).toBe("full");
    expect(doctor?.textContent).toContain("เกิดอะไรขึ้น");
    expect(doctor?.textContent).toContain("ทำไมเครื่องถึงงง");
    expect(doctor?.textContent).toContain("ลองตรวจ 2 จุดนี้");

    clang.run.mockImplementationOnce(async (req) => emptyResult(req));
    await chooseEngine(host, /Clang WASM/);
    await act(async () => button(host, /^รัน/).click());
    expect(clang.run.mock.calls[0]?.[0].strictWarnings).toBeUndefined();
  });

  it("Stage 3 (guided): shows raw diagnostics first and collapses Thai Compiler Doctor in details", async () => {
    runner.run.mockImplementationOnce(async (req) => errResult(req));
    const host = await mount("university-c", "stage-03-loops-and-modular-atm");
    expect(host.querySelector('[data-slot="production-banner"]')).toBeNull();
    await act(async () => button(host, /^รัน/).click());
    const raw = host.querySelector('ul[aria-label="ข้อความจากตัวแปลภาษา"]');
    const doctor = host.querySelector('details[data-slot="compiler-doctor"]') as HTMLDetailsElement;
    expect(raw?.textContent).toContain("undeclared identifier 'x'");
    expect(doctor).not.toBeNull();
    expect(doctor.dataset.band).toBe("guided");
    expect(doctor.open).toBe(false);
    expect(raw && doctor && raw.compareDocumentPosition(doctor) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("Stage 6 C (production): shows Clang -Wall -Wextra banner and sets strictWarnings on Clang RunRequest", async () => {
    const host = await mount("university-c", "stage-06-linked-list-stack-queue");
    expect(host.querySelector('[data-slot="production-banner"]')?.textContent).toContain("โหมดมาตรฐานงานจริง: Clang -Wall -Wextra");
    clang.run.mockImplementationOnce(async (req) => errResult(req));
    await chooseEngine(host, /Clang WASM/);
    await act(async () => button(host, /^รัน/).click());
    expect(clang.run.mock.calls[0]?.[0].strictWarnings).toBe(true);
    const doctor = host.querySelector('details[data-slot="compiler-doctor"]') as HTMLDetailsElement;
    expect(doctor.dataset.band).toBe("production");
    expect(doctor.open).toBe(false);
  });

  it("nu-303203 Stage 9 shows production banner only at Tier 3", async () => {
    const { lesson, starterCode } = loadLesson("c-cpp", "nu-303203", "stage-09-lab08-thingspeak-cloud");
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const render = (tier: MasteryTier) =>
      act(async () =>
        root?.render(
          <DepthContext value={tier}>
            <Workbench
              lessonKey="c-cpp/nu-303203/s9"
              lesson={toClientLesson(lesson)}
              starterCode={starterCode}
              onCodeChange={() => {}}
              onResult={() => {}}
              onChecked={() => {}}
              focusPin={null}
            />
          </DepthContext>,
        ),
      );
    await render(2);
    expect(host.querySelector('[data-slot="production-banner"]')).toBeNull();
    await render(3);
    expect(host.querySelector('[data-slot="production-banner"]')?.textContent).toBe("โหมดมาตรฐานงานจริง");
  });

  it("renders crisp exerciseTag badges for legacy-debug and spec-only exercises", async () => {
    const { lesson, starterCode } = loadLesson("c-cpp", "university-c", "stage-06-linked-list-stack-queue");
    const client = {
      ...toClientLesson(lesson),
      exercises: [
        { id: "leg", kind: "drill" as const, exerciseTag: "legacy-debug" as const, titleTh: "บั๊กเก่า", minTier: 1 as const, starterCode: "int main(void){}" },
        { id: "spc", kind: "challenge" as const, exerciseTag: "spec-only" as const, titleTh: "สเปกเปล่า", minTier: 1 as const, starterCode: "int main(void){}" },
      ],
    };
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () =>
      root?.render(
        <Workbench
          lessonKey="c-cpp/university-c/tags"
          lesson={client}
          starterCode={starterCode}
          onCodeChange={() => {}}
          onResult={() => {}}
          onChecked={() => {}}
          focusPin={null}
        />,
      ),
    );
    const tabs = [...host.querySelectorAll<HTMLButtonElement>('[aria-label="แท็บงานบนโต๊ะทดลอง"] [role="tab"]')];
    await act(async () => tabs.find((t) => t.textContent === "แบบฝึก 1")?.click());
    expect(host.querySelector('[data-slot="exercise-tag"][data-tag="legacy-debug"]')?.textContent).toBe("ซ่อมโค้ดเก่า (Legacy Debug)");
    await act(async () => tabs.find((t) => t.textContent === "แบบฝึก 2")?.click());
    expect(host.querySelector('[data-slot="exercise-tag"][data-tag="spec-only"]')?.textContent).toBe("โจทย์ตามสเปก (Spec-Only)");
  });
});
