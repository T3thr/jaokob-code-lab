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
    act(() => root?.render(<CodeEditor initialCode="int main(void) {}" label="main.c" onChange={onChange} onRun={onRun} />));

    const content = host.querySelector<HTMLElement>(".cm-content");
    content?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...modifier }));

    expect(onRun).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
  });
});
