// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CodexToast, TOAST_MS } from "./CodexToast";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.useRealTimers();
});

let unlock: (ids: string[]) => void = () => {};
function Host() {
  const [ids, setIds] = useState<readonly string[]>([]);
  unlock = setIds;
  return (
    <>
      <button type="button" id="run">
        run
      </button>
      <CodexToast ids={ids} onClose={() => setIds([])} />
    </>
  );
}
function mount() {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<Host />));
  document.querySelector<HTMLElement>("#run")?.focus();
}
const region = () => document.querySelector('[role="status"]') as HTMLElement;
const close = () => document.querySelector<HTMLButtonElement>('[aria-label="ปิดการแจ้งเตือน"]');
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("<CodexToast /> (FR-P26-CDX-001)", () => {
  it("speaks through a region that was already there, names a few and leaves on its own", () => {
    mount();
    expect(region().textContent).toBe("");
    act(() => unlock(["keywords:int", "keywords:for", "stdlib:printf", "operators:++", "operators:<", "keywords:if"]));
    expect(region().textContent).toContain("ปลดล็อกความรู้ใหม่ 6 รายการ");
    expect(region().textContent).toContain("int, for, printf() และอีก 3");
    expect(region().querySelector("a")?.getAttribute("href")).toBe("/codex");
    expect(document.activeElement?.id).toBe("run");
    wait(TOAST_MS - 1);
    expect(close()).not.toBeNull();
    wait(1);
    expect(region().textContent).toBe("");
  });

  it("starts its time again for a newer unlock", () => {
    mount();
    act(() => unlock(["keywords:int"]));
    wait(TOAST_MS - 1);
    act(() => unlock(["keywords:for"]));
    wait(TOAST_MS - 1);
    expect(region().textContent).toContain("for");
    wait(1);
    expect(region().textContent).toBe("");
  });

  it("stays while the keyboard is on it, and closing it gives the focus back", () => {
    mount();
    act(() => unlock(["keywords:int"]));
    act(() => close()?.focus());
    wait(TOAST_MS * 3);
    expect(close()).not.toBeNull();
    act(() => close()?.click());
    expect(region().textContent).toBe("");
    expect(document.activeElement?.id).toBe("run");
  });
});
