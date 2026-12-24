"use client";

import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { MasteryTier } from "@/components/tiers";
import { useDepthOpen } from "./depth";

/** Proofs, standards and datasheet detail a first read can skip: closed at พื้นฐาน, open from `minTier` up. */
export function DeepDive({
  title,
  minTier = 2,
  children,
}: {
  title: string;
  minTier?: MasteryTier;
  children: ReactNode;
}) {
  return (
    <details
      data-slot="deep-dive"
      {...useDepthOpen(minTier)}
      className="group my-4 border-l-2 border-hairline-strong bg-surface"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2 text-sm leading-6 font-medium transition-colors duration-150 hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{title}</span>
        <ChevronDownIcon
          size={16}
          strokeWidth={1.5}
          aria-hidden
          className="shrink-0 text-ink-muted transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="px-4 pt-1 pb-3 [&>:first-child]:mt-0 [&>:last-child]:mb-0">{children}</div>
    </details>
  );
}

/** One misconception against the truth and the fix. `danger` is for mistakes that damage real hardware. */
export function TrapCard({
  belief,
  truth,
  fix,
  severity = "warn",
}: {
  belief: ReactNode;
  truth: ReactNode;
  fix: ReactNode;
  severity?: "warn" | "danger";
}) {
  const rows = [
    ["ที่มักเข้าใจผิด", belief],
    ["ความจริง", truth],
    ["วิธีเขียนที่ถูก", fix],
  ] as const;
  return (
    <dl
      className={`not-prose my-6 grid gap-3 border-l-2 pl-4 text-base leading-7 ${severity === "danger" ? "border-danger" : "border-warn"}`}
    >
      {rows.map(([label, text]) => (
        <div key={label} className="grid gap-x-4 @md:grid-cols-[104px_minmax(0,1fr)]">
          <dt className="text-sm leading-7 text-ink-muted">{label}</dt>
          <dd className="min-w-0">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
