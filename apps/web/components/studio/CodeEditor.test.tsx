// @vitest-environment happy-dom
import { EditorView } from "@codemirror/view";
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

describe("<CodeEditor /> Tab indentation and keyboard exit (WCAG 2.1.2)", () => {
  function mount(initialCode: string) {
    const onRun = vi.fn();
    const onChange = vi.fn();
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(
        <CodeEditor initialCode={initialCode} label="main.c" onChange={onChange} onRun={onRun} />,
      ),
    );
    const content = host.querySelector<HTMLElement>(".cm-content") as HTMLElement;
    const view = EditorView.findFromDOM(content) as EditorView;
    /** Returns whether the editor kept the key; a Tab it does not keep moves the browser's focus. */
    const press = (key: "Tab" | "Escape" | "Enter" | "a" | "f", init: KeyboardEventInit = {}) =>
      !content.dispatchEvent(
        new KeyboardEvent("keydown", {
          key,
          keyCode: { Tab: 9, Escape: 27, Enter: 13, a: 65, f: 70 }[key],
          bubbles: true,
          cancelable: true,
          ...init,
        }),
      );
    const doc = () => view.state.doc.toString();
    return { view, press, doc, content, onRun, onChange };
  }

  it("Tab indents the caret's line by two spaces and Shift+Tab takes them back", () => {
    const { press, doc } = mount("int a;\nint b;");
    expect(press("Tab")).toBe(true);
    expect(doc()).toBe("  int a;\nint b;");
    expect(press("Tab", { shiftKey: true })).toBe(true);
    expect(doc()).toBe("int a;\nint b;");
  });

  it("Tab and Shift+Tab move every selected line", () => {
    const { view, press, doc } = mount("int a;\nint b;\nint c;");
    view.dispatch({ selection: { anchor: 0, head: 10 } });
    press("Tab");
    expect(doc()).toBe("  int a;\n  int b;\nint c;");
    press("Tab", { shiftKey: true });
    expect(doc()).toBe("int a;\nint b;\nint c;");
  });

  it.each([
    ["a collapsed caret", 0, false],
    ["a collapsed caret, backwards", 0, true],
    ["an active selection", 10, false],
    ["an active selection, backwards", 10, true],
  ])("one Escape, then Tab leaves the editor from %s", (_, head, shiftKey) => {
    const { view, press, doc } = mount("  int a;\n  int b;");
    view.dispatch({ selection: { anchor: 0, head } });
    press("Escape");
    expect(view.state.selection.main.empty).toBe(true);
    expect(press("Tab", { shiftKey })).toBe(false);
    expect(doc()).toBe("  int a;\n  int b;");
  });

  it("goes back to indenting once another key follows Escape", () => {
    const { press, doc } = mount("int a;");
    press("Escape");
    press("a");
    expect(press("Tab")).toBe(true);
    expect(doc()).toBe("  int a;");
  });

  it("Escape still closes the search panel from inside the code", () => {
    const { view, press } = mount("int a;");
    press("f", { ctrlKey: true });
    expect(view.dom.querySelector(".cm-search")).not.toBeNull();
    press("Escape");
    expect(view.dom.querySelector(".cm-search")).toBeNull();
    expect(press("Tab")).toBe(false);
  });

  it("announces the keys and keeps Ctrl/Cmd+Enter for running", () => {
    const { press, doc, content, onRun, onChange } = mount("int a;");
    expect(content.getAttribute("aria-keyshortcuts")).toBe(
      "Control+Enter Meta+Enter Tab Shift+Tab Escape",
    );
    press("Enter", { ctrlKey: true });
    press("Enter", { metaKey: true });
    expect(onRun).toHaveBeenCalledTimes(2);
    expect(onChange).not.toHaveBeenCalled();
    expect(doc()).toBe("int a;");
  });
});
