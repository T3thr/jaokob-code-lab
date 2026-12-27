"use client";

import { ChevronLeftIcon, ChevronRightIcon, RotateCcwIcon } from "lucide-react";
import { useId, useState } from "react";

export interface WalkthroughStep {
  id?: string;
  titleTh: string;
  line?: number;
  codeSnippet?: string;
  stateSummaryTh: string;
  explanationTh: string;
}

export interface StepWalkthroughProps {
  title: string;
  code?: string;
  steps: readonly WalkthroughStep[];
}

const btnClass =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[8px] border border-hairline-strong bg-raised px-3 text-sm font-medium transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.98] aria-disabled:cursor-not-allowed aria-disabled:opacity-60 motion-reduce:transition-none";

/** Reusable data-driven MDX stepper pairing code lines, machine state, and Thai explanations. */
export function StepWalkthrough({ title, code, steps }: StepWalkthroughProps) {
  const [index, setIndex] = useState(0);
  const titleId = useId();
  if (!steps.length) return null;
  const safeIndex = Math.min(index, steps.length - 1);
  const active = steps[safeIndex] as WalkthroughStep;
  const lines = code ? code.split("\n") : [];

  return (
    <section
      data-slot="step-walkthrough"
      aria-labelledby={titleId}
      className="not-prose @container my-6 grid min-w-0 grid-cols-1 gap-4 rounded-[12px] border border-hairline bg-surface p-4"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={titleId} className="text-base font-medium text-ink-primary">
          {title}
        </h3>
        <span className="font-mono text-xs text-ink-muted tabular-nums">
          ขั้น {safeIndex + 1}/{steps.length}
        </span>
      </header>

      <fieldset className="flex flex-wrap gap-1" aria-label="เลือกขั้นการทำงาน">
        <legend className="sr-only">เลือกขั้นการทำงาน</legend>
        {(() => {
          const seen = new Map<string, number>();
          return steps.map((step, i) => {
            const base = step.id ?? `${step.titleTh}-${step.line ?? "x"}-${step.stateSummaryTh}`;
            const count = (seen.get(base) ?? 0) + 1;
            seen.set(base, count);
            const stepKey = count === 1 ? base : `${base}#${count}`;
            const selected = i === safeIndex;
            return (
              <button
                key={stepKey}
                type="button"
                aria-pressed={selected}
                onClick={() => setIndex(i)}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-[8px] border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none ${
                  selected
                    ? "border-accent bg-tint text-ink-primary"
                    : "border-hairline bg-canvas text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {i + 1}. {step.titleTh}
              </button>
            );
          });
        })()}
      </fieldset>

      {lines.length > 0 && (
        <div className="min-w-0 overflow-x-auto rounded-[8px] border border-hairline bg-deepest p-3 font-mono text-xs leading-6 [font-variant-ligatures:none]">
          {lines.map((text, idx) => {
            const lineNo = idx + 1;
            const highlighted = active.line === lineNo;
            return (
              <div
                key={`L${lineNo}`}
                data-highlighted={highlighted || undefined}
                className={`flex gap-3 rounded-[4px] px-2 ${highlighted ? "bg-tint text-ink-primary" : "text-ink-secondary"}`}
              >
                <span className="w-6 shrink-0 select-none text-right text-ink-muted tabular-nums">
                  {lineNo}
                </span>
                <span className="whitespace-pre">{text || " "}</span>
              </div>
            );
          })}
        </div>
      )}

      {!lines.length && active.codeSnippet && (
        <pre className="min-w-0 overflow-x-auto rounded-[8px] border border-hairline bg-deepest p-3 font-mono text-xs leading-6 [font-variant-ligatures:none]">
          {active.codeSnippet}
        </pre>
      )}

      <div role="status" className="grid gap-2 rounded-[8px] border border-hairline bg-canvas p-3 text-sm leading-6">
        <p className="font-medium text-ink-primary">{active.titleTh}</p>
        <p className="font-mono text-xs text-link tabular-nums">สถานะ: {active.stateSummaryTh}</p>
        <p className="text-ink-secondary">{active.explanationTh}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-disabled={safeIndex === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className={btnClass}
        >
          <ChevronLeftIcon size={16} strokeWidth={1.5} aria-hidden />
          ย้อนกลับ
        </button>
        <button
          type="button"
          aria-disabled={safeIndex === steps.length - 1}
          onClick={() => setIndex((i) => Math.min(steps.length - 1, i + 1))}
          className={btnClass}
        >
          ถัดไป
          <ChevronRightIcon size={16} strokeWidth={1.5} aria-hidden />
        </button>
        <button
          type="button"
          aria-disabled={safeIndex === 0}
          onClick={() => setIndex(0)}
          className={btnClass}
        >
          <RotateCcwIcon size={16} strokeWidth={1.5} aria-hidden />
          เริ่มใหม่
        </button>
      </div>
    </section>
  );
}
