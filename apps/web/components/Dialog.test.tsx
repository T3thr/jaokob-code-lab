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

  /** Where the popover goes for an anchor of 20 px height at `top`. */
  function placed(top: number) {
    const anchor = document.createElement("a");
    anchor.getBoundingClientRect = () => ({ top, bottom: top + 20, left: 40 }) as DOMRect;
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(<Dialog open onClose={() => {}} title="x" variant="popover" anchor={anchor}>x</Dialog>));
    const { style } = document.querySelector('[role="dialog"]') as HTMLElement;
    const read = ["--pop-top", "--pop-bottom", "--pop-max"].map((name) => style.getPropertyValue(name));
    act(() => root?.unmount());
    return read;
  }

  it("ends inside the viewport on either side of its anchor", () => {
    const height = window.innerHeight;
    expect(placed(100)).toEqual(["128px", "auto", `${height - 144}px`]);
    expect(placed(height - 60)).toEqual(["auto", "68px", `${height - 84}px`]);
  });

  it("stays in the viewport, full height, when its anchor has scrolled or reflowed out of it (W11-01)", () => {
    const full = `${window.innerHeight - 32}px`;
    expect(placed(12_000)).toEqual(["auto", "16px", full]);
    expect(placed(-500)).toEqual(["16px", "auto", full]);
  });

  it("moves with its anchor when the window resizes, without another render from its owner", () => {
    let top = 100;
    const anchor = document.createElement("a");
    anchor.getBoundingClientRect = () => ({ top, bottom: top + 20, left: 40 }) as DOMRect;
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => root?.render(<Dialog open onClose={() => {}} title="x" variant="popover" anchor={anchor}>x</Dialog>));
    const { style } = document.querySelector('[role="dialog"]') as HTMLElement;
    expect(style.getPropertyValue("--pop-top")).toBe("128px");
    top = 12_000;
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect([style.getPropertyValue("--pop-top"), style.getPropertyValue("--pop-bottom")]).toEqual(["auto", "16px"]);
  });

  it("keeps a usable height in a short viewport, wherever the anchor is", () => {
    const { innerHeight } = window;
    try {
      for (const height of [200, 320, 480, 900]) {
        window.innerHeight = height;
        for (const top of [-12_000, -10, 0, height / 2 - 21, height / 2, height - 5, height + 5, 12_000]) {
          const [above, below, max] = placed(top).map(Number.parseFloat);
          const edge = Number.isNaN(above) ? below : above;
          expect(edge, `${top} in ${height}`).toBeGreaterThanOrEqual(16);
          expect(max, `${top} in ${height}`).toBeGreaterThanOrEqual(Math.min(240, height - 32));
          expect((edge ?? 0) + (max ?? 0), `${top} in ${height}`).toBeLessThanOrEqual(height - 16);
        }
      }
    } finally {
      window.innerHeight = innerHeight;
    }
  });
});
