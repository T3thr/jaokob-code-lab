"use client";

import { createContext, type ToggleEvent, use, useState } from "react";
import type { MasteryTier } from "@/components/tiers";

/** The depth the learner reads this lesson at: 1 พื้นฐาน, 2 ลงลึก, 3 มืออาชีพ. */
export const DepthContext = createContext<MasteryTier>(1);

/** Props of a <details> that opens from `minTier` up. The learner's own toggle wins until the depth changes. */
export function useDepthOpen(minTier: MasteryTier) {
  const tier = use(DepthContext);
  const [own, setOwn] = useState<{ tier: MasteryTier; open: boolean } | null>(null);
  const open = own?.tier === tier ? own.open : tier >= minTier;
  return {
    open,
    // Fires for our own changes too; those already match.
    onToggle: (event: ToggleEvent<HTMLDetailsElement>) => {
      const next = event.currentTarget.open;
      if (next !== open) setOwn({ tier, open: next });
    },
  };
}
