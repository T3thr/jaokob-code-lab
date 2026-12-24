"use client";

import { XIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { codexTitles } from "@/lib/codex";

export const TOAST_MS = 8000;
/** Names that fit one line; the rest are a number. One low card leaves a phone its result tabs. */
const NAMED = 3;

/**
 * Says which Codex entries a run just unlocked, in the bottom left corner. It never takes the focus, waits
 * while a pointer or the focus is on it, and lies under the tutor dock and every dialog, so they keep the
 * page to themselves (W4-03). The live region is always there: one that arrives with its text is often not read.
 */
export function CodexToast({ ids, onClose }: { ids: readonly string[]; onClose: () => void }) {
  const [held, setHeld] = useState(false);
  /** Where the focus came from, to go back there when the button under it disappears. */
  const from = useRef<HTMLElement | null>(null);
  const close = useEffectEvent(onClose);
  const titles = codexTitles(ids);
  const shown = titles.length > 0;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new unlock while one is on show starts the wait again
  useEffect(() => {
    if (!shown || held) return;
    const timer = setTimeout(() => close(), TOAST_MS);
    return () => clearTimeout(timer);
  }, [ids, shown, held]);

  function dismiss() {
    setHeld(false);
    onClose();
    if (from.current?.isConnected) from.current.focus({ preventScroll: true });
    from.current = null;
  }

  return (
    <div
      role="status"
      data-slot="codex-toast"
      className="pointer-events-none fixed bottom-3 left-3 z-30 w-[min(360px,calc(100vw-76px))] md:bottom-4 md:left-4"
    >
      {shown && (
        // biome-ignore lint/a11y/noStaticElementInteractions: the pointer resting here only holds the timer
        <div
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={(event) => {
            setHeld(true);
            if (!event.currentTarget.contains(event.relatedTarget)) from.current = event.relatedTarget as HTMLElement | null;
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false);
          }}
          className="pointer-events-auto flex items-center rounded-[12px] border border-hairline-strong bg-surface py-1 pr-1 pl-3 text-ink-primary transition-[opacity,transform] duration-200 ease-workbench starting:translate-y-2 starting:opacity-0 motion-reduce:transition-none"
        >
          <div className="min-w-0 flex-1 py-1 text-sm leading-6">
            <p className="font-medium whitespace-nowrap">
              ปลดล็อกความรู้ใหม่ <span className="tabular-nums">{titles.length}</span> รายการ
            </p>
            <p className="truncate font-mono text-xs leading-5 text-ink-secondary [font-variant-ligatures:none]">
              {titles.slice(0, NAMED).join(", ")}
              {titles.length > NAMED && ` และอีก ${titles.length - NAMED}`}
            </p>
          </div>
          <Link
            href="/codex"
            className="inline-flex min-h-11 shrink-0 items-center rounded-[8px] px-2 text-sm font-medium text-link underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-accent"
          >
            ดูในคลัง
          </Link>
          <button
            type="button"
            onClick={dismiss}
            aria-label="ปิดการแจ้งเตือน"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-[8px] text-ink-secondary transition-colors duration-150 hover:bg-raised hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent"
          >
            <XIcon size={18} strokeWidth={1.5} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
