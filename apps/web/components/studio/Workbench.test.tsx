// @vitest-environment happy-dom
import { emptyResult, type RunRequest, type RunResult } from "@cp/code-runner";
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
  CodeEditor: (props: { initialCode: string; onChange: (code: string) => void }) => (
    <textarea aria-label="code" defaultValue={props.initialCode} onChange={(e) => props.onChange(e.target.value)} />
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
