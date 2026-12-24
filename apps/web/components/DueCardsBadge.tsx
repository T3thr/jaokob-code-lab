"use client";

import { useEffect, useState } from "react";
import { learnerStore } from "@/lib/db";

/**
 * How many cards are due for review, or nothing. The slot keeps its width (and floats over the icon
 * on a phone), so the count can arrive after hydration without moving the bar.
 * shortcut: counts cards by their row alone, filter by catalog id if a card is ever renamed or removed.
 */
export function DueCardsBadge() {
  const [due, setDue] = useState(0);
  useEffect(() => {
    let live = true;
    const store = learnerStore();
    const count = async () => {
      const cards = await store.cards();
      const now = Date.now();
      if (live) setDue(cards.filter((card) => card.dueAt <= now).length);
    };
    // Coming back to the tab catches cards that fell due meanwhile and reviews made in another tab.
    const onShow = () => {
      if (document.visibilityState === "visible") void count();
    };
    void count();
    const off = store.onCardsChange(() => void count());
    document.addEventListener("visibilitychange", onShow);
    return () => {
      live = false;
      off();
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);
  return (
    <span className="absolute top-1 right-1 inline-flex justify-start sm:static sm:-mr-2 sm:ml-1 sm:w-6 sm:shrink-0">
      {due > 0 && (
        <span
          role="img"
          aria-label={`ถึงรอบทบทวน ${due} ใบ`}
          className="rounded-[4px] border border-hairline-strong bg-raised px-1 font-mono text-xs leading-4 font-normal text-ink-primary tabular-nums"
        >
          {due}
        </span>
      )}
    </span>
  );
}
