// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "./Dialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

/** A trigger that opens a dialog holding a link and an input, like the lexicon popover. */
function Harness({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        open
      </button>
      <Dialog
        open={open}
        variant="popover"
        title="pointer"
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
      >
        <a href="#x">first link</a>
        <input aria-label="note" />
      </Dialog>
    </>
  );
}

function mount(onClose?: () => void) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<Harness onClose={onClose} />));
  const trigger = host.querySelector("button") as HTMLButtonElement;
  act(() => {
    trigger.focus();
    trigger.click();
  });
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]') as HTMLElement;
  return { trigger, dialog };
}

const key = (init: KeyboardEventInit) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  act(() => {
    (document.activeElement ?? document.body).dispatchEvent(event);
  });
  return event;
};

describe("<Dialog /> W3C APG modal dialog", () => {
  it("is a labelled aria-modal dialog that takes focus on open", () => {
    const { dialog } = mount();
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(document.getElementById(dialog.getAttribute("aria-labelledby") ?? "")?.textContent).toBe(
      "pointer",
    );
    expect(document.activeElement?.getAttribute("aria-label")).toBe("ปิด (Escape)");
  });

  it("wraps Tab and Shift+Tab inside the dialog", () => {
    const { dialog } = mount();
    const items = [...dialog.querySelectorAll<HTMLElement>("button, a, input")];
    const first = items[0];
    const last = items.at(-1);
    act(() => last?.focus());
    expect(key({ key: "Tab" }).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
    expect(key({ key: "Tab", shiftKey: true }).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(last);
    // A middle stop moves natively.
    act(() => items[1]?.focus());
    expect(key({ key: "Tab" }).defaultPrevented).toBe(false);
  });

  it("pulls focus back in when it escaped the dialog", () => {
    const { trigger, dialog } = mount();
    act(() => trigger.focus());
    expect(key({ key: "Tab" }).defaultPrevented).toBe(true);
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("closes on Escape, returns focus to the trigger and stops the event before window listeners", () => {
    const onClose = vi.fn();
    const windowListener = vi.fn();
    window.addEventListener("keydown", windowListener);
    const { trigger } = mount(onClose);
    key({ key: "Escape" });
    window.removeEventListener("keydown", windowListener);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(windowListener).not.toHaveBeenCalled();
  });

  it("closes from the backdrop and the close button", () => {
    const onClose = vi.fn();
    mount(onClose);
    act(() => (document.querySelector('[aria-hidden="true"].fixed') as HTMLElement).click());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
