"use client";

import { useId, useState } from "react";

export interface CodeSide {
  labelTh: string;
  badgeTh?: string;
  tone?: "neutral" | "warn" | "pass";
  code: string;
  noteTh: string;
}

export interface CompareCodeProps {
  title: string;
  summaryTh?: string;
  left: CodeSide;
  right: CodeSide;
  verdictTh?: string;
}

type ViewMode = "both" | "left" | "right";

const TONE_BORDER: Record<NonNullable<CodeSide["tone"]>, string> = {
  neutral: "border-hairline",
  warn: "border-warn",
  pass: "border-pass",
};

const TONE_BADGE: Record<NonNullable<CodeSide["tone"]>, string> = {
  neutral: "text-ink-secondary",
  warn: "text-warn",
  pass: "text-pass",
};

function CodePanel({ side }: { side: CodeSide }) {
  const tone = side.tone ?? "neutral";
  return (
    <article className={`grid min-w-0 content-start gap-2 rounded-[8px] border bg-canvas p-3 ${TONE_BORDER[tone]}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-medium text-ink-primary">{side.labelTh}</h4>
        {side.badgeTh && (
          <span className={`rounded-[4px] border border-hairline px-2 py-0.5 font-mono text-xs ${TONE_BADGE[tone]}`}>
            {side.badgeTh}
          </span>
        )}
      </div>
      <pre className="min-w-0 overflow-x-auto rounded-[6px] bg-deepest p-3 font-mono text-xs leading-6 text-ink-primary [font-variant-ligatures:none]">
        {side.code}
      </pre>
      <p className="text-sm leading-6 text-ink-secondary">{side.noteTh}</p>
    </article>
  );
}

/** Side-by-side (desktop) / stacked (mobile) code comparison MDX primitive. */
export function CompareCode({ title, summaryTh, left, right, verdictTh }: CompareCodeProps) {
  const [view, setView] = useState<ViewMode>("both");
  const titleId = useId();
  const radioName = useId();
  const options: { value: ViewMode; label: string }[] = [
    { value: "both", label: "เทียบคู่" },
    { value: "left", label: left.labelTh },
    { value: "right", label: right.labelTh },
  ];

  return (
    <section
      data-slot="compare-code"
      aria-labelledby={titleId}
      className="not-prose @container my-6 grid min-w-0 grid-cols-1 gap-4 rounded-[12px] border border-hairline bg-surface p-4"
    >
      <header className="grid gap-1">
        <h3 id={titleId} className="text-base font-medium text-ink-primary">
          {title}
        </h3>
        {summaryTh && <p className="text-sm leading-6 text-ink-secondary">{summaryTh}</p>}
      </header>

      <fieldset className="min-w-0">
        <legend className="sr-only">เลือกรูปแบบการเปรียบเทียบโค้ด</legend>
        <div className="flex flex-wrap gap-1">
          {options.map((option) => (
            <label
              key={option.value}
              className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-[8px] border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:text-ink-primary has-[:checked]:border-accent has-[:checked]:bg-tint has-[:checked]:text-ink-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent motion-reduce:transition-none"
            >
              <input
                type="radio"
                name={radioName}
                value={option.value}
                checked={view === option.value}
                onChange={() => setView(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className={`grid min-w-0 grid-cols-1 gap-3 ${view === "both" ? "@lg:grid-cols-2" : ""}`}>
        {(view === "both" || view === "left") && <CodePanel side={left} />}
        {(view === "both" || view === "right") && <CodePanel side={right} />}
      </div>

      {verdictTh && (
        <p role="status" className="rounded-[8px] bg-raised p-3 text-sm leading-6 text-ink-primary">
          {verdictTh}
        </p>
      )}
    </section>
  );
}
