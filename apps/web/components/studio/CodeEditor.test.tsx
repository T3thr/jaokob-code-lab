// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CodeEditor } from "./CodeEditor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("<CodeEditor /> run shortcut", () => {
  it.each([
    ["Ctrl+Enter", { ctrlKey: true }],
    ["Cmd+Enter", { metaKey: true }],
  ])("%s runs the code instead of inserting basicSetup's blank line", (_, modifier) => {
    const onRun = vi.fn();
    const onChange = vi.fn();
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(
        <CodeEditor
          initialCode="int main(void) {}"
          label="main.c"
          onChange={onChange}
          onRun={onRun}
        />,
      ),
    );

    const content = host.querySelector<HTMLElement>(".cm-content");
    content?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...modifier }),
    );

    expect(onRun).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("<CodeEditor /> activeLine", () => {
  const code = "int main(void) {\n  int a = 1;\n  return a;\n}";
  function mount() {
    const onChange = vi.fn();
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const show = (activeLine?: number | null) =>
      act(() =>
        root?.render(
          <CodeEditor
            initialCode={code}
            label="main.c"
            onChange={onChange}
            onRun={() => {}}
            activeLine={activeLine}
          />,
        ),
      );
    const marked = () => [...host.querySelectorAll(".cm-stepLine")].map((el) => el.textContent);
    return { show, marked, onChange, host };
  }

  it("marks the 1-based line, moves with the prop and clears on null", () => {
    const { show, marked, onChange, host } = mount();
    show(2);
    expect(marked()).toEqual(["  int a = 1;"]);
    // The caret line keeps its own decoration: the debugger never moves the learner's cursor.
    expect(host.querySelector(".cm-activeLine")?.textContent).toBe("int main(void) {");
    show(3);
    expect(marked()).toEqual(["  return a;"]);
    show(null);
    expect(marked()).toEqual([]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([undefined, 0, 5, 999])("marks nothing for %s", (line) => {
    const { show, marked } = mount();
    show(line);
    expect(marked()).toEqual([]);
  });
});
