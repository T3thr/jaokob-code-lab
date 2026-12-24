"use client";

import { XIcon } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useEffectEvent, useId, useReducer, useRef } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /**
   * popover: anchored 360 px popover from 768 px up, bottom sheet below.
   * navigation: left drawer from 768 px up, bottom sheet below.
   */
  variant: "popover" | "navigation";
  /** Popover placement anchor (the trigger). */
  anchor?: HTMLElement | null;
  children: ReactNode;
}

/**
 * Fixed coordinates under (or, near the bottom, over) the anchor. The anchor may have scrolled or
 * reflowed out of view since it was clicked, so the edge is clamped: 16 px margins, 240 px to read in.
 */
function placement(anchor: HTMLElement | null | undefined): CSSProperties {
  if (!anchor) return {};
  const rect = anchor.getBoundingClientRect();
  const height = window.innerHeight;
  const below = rect.bottom < height / 2;
  const lowest = height - 16 - Math.min(240, height - 32);
  const edge = Math.max(16, Math.min(below ? rect.bottom + 8 : height - rect.top + 8, lowest));
  return {
    "--pop-left": `${Math.max(16, Math.min(rect.left, window.innerWidth - 376))}px`,
    "--pop-top": below ? `${edge}px` : "auto",
    "--pop-bottom": below ? "auto" : `${edge}px`,
    "--pop-max": `${height - edge - 16}px`,
  } as CSSProperties;
}

const PANEL = {
  popover:
    "md:inset-x-auto md:top-(--pop-top) md:bottom-(--pop-bottom) md:left-(--pop-left) md:w-[360px] md:max-h-[min(560px,var(--pop-max,calc(100dvh-32px)))] md:rounded-[16px]",
  navigation:
    "md:inset-y-0 md:right-auto md:left-0 md:w-[320px] md:max-h-none md:rounded-none md:border-r",
};

/**
 * W3C APG modal dialog: role="dialog" + aria-modal, focus moves in on open, Tab and Shift+Tab wrap
 * inside, Escape closes, and focus returns to the element that opened it.
 */
export function Dialog({ open, onClose, title, variant, anchor, children }: DialogProps) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(onClose);
  const [, place] = useReducer((renders: number) => renders + 1, 0);

  useEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    const returnTo = active instanceof HTMLElement && active !== document.body ? active : null;
    const node = panel.current;
    (node?.querySelector<HTMLElement>(FOCUSABLE) ?? node)?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Only the topmost layer closes: the JaoKob dock listens on window, after this.
        event.stopPropagation();
        close();
        return;
      }
      if (event.key !== "Tab" || !node) return;
      const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = items[0];
      const last = items.at(-1);
      const current = document.activeElement;
      if (!first || !last) {
        event.preventDefault();
        node.focus();
      } else if (!node.contains(current)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && (current === first || current === node)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    // Coordinates of the old viewport can put the panel, and its close button, outside the new one.
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
      if (returnTo?.isConnected) returnTo.focus();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-50 bg-deepest opacity-60"
        onClick={() => close()}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={variant === "popover" ? placement(anchor) : undefined}
        className={`fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col overflow-y-auto rounded-t-[16px] border border-hairline bg-surface text-ink-primary shadow-[var(--elevation-popover)] outline-none transition-[opacity,transform] duration-200 ease-workbench starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none ${PANEL[variant]}`}
      >
        <header className="flex min-h-14 shrink-0 items-center gap-3 border-b border-hairline px-4">
          <h2 id={titleId} className="min-w-0 flex-1 text-base font-medium">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => close()}
            aria-label="ปิด (Escape)"
            className="inline-flex size-11 items-center justify-center rounded-[8px] text-ink-secondary transition-colors duration-150 hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent md:size-9"
          >
            <XIcon size={18} strokeWidth={1.5} aria-hidden />
          </button>
        </header>
        <div className="p-4">{children}</div>
      </div>
    </>,
    document.body,
  );
}
