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
const runner = vi.hoisted(() => ({ run: vi.fn<(request: RunRequest) => Promise<RunResult>>() }));
vi.mock("@/lib/db", () => ({ learnerStore: () => store }));
vi.mock("@/lib/runner", () => ({ browserRunner: () => runner }));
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
