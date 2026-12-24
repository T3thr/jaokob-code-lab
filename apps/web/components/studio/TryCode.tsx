"use client";

import { ArrowRightIcon } from "lucide-react";
import { createContext, use } from "react";

/** What a lesson asks the Workbench to open: an exercise tab, or the Sandbox with this code in it. */
export interface TryRequest {
  exerciseId?: string;
  code?: string;
}

export const TryCodeContext = createContext<((request: TryRequest) => void) | null>(null);

/** Sends the reader from the lesson to the Workbench. Outside a Studio there is none, so nothing shows. */
export function TryCode({ exerciseId, title, code }: TryRequest & { title?: string }) {
  const open = use(TryCodeContext);
  if (!open) return null;
  return (
    <button
      type="button"
      onClick={() => open({ exerciseId, code })}
      className="not-prose my-4 inline-flex min-h-11 max-w-full items-center gap-2 rounded-[8px] border border-hairline-strong bg-raised px-3 py-2 text-left text-sm leading-6 font-medium transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className="min-w-0">{title ? `ลองบนโต๊ะทดลอง: ${title}` : "ลองบนโต๊ะทดลอง"}</span>
      <ArrowRightIcon size={16} strokeWidth={1.5} aria-hidden className="shrink-0 text-ink-muted" />
    </button>
  );
}
