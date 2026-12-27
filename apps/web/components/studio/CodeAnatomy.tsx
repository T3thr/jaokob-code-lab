"use client";

import { useId, useState } from "react";

export interface AnatomyPart {
  id: string;
  token: string;
  line?: number;
  roleTh: string;
  detailTh: string;
}

export interface VariableLifeline {
  name: string;
  scopeTh: string;
  bornLine: number;
  endLine: number;
  storage?: "stack" | "heap" | "static" | "global";
}

export interface CodeAnatomyProps {
  title: string;
  code: string;
  parts: readonly AnatomyPart[];
  lifelines?: readonly VariableLifeline[];
}

const STORAGE_LABEL: Record<NonNullable<VariableLifeline["storage"]>, string> = {
  stack: "Stack",
  heap: "Heap",
  static: "Static",
  global: "Global",
};

/** Interactive token/line X-Ray inspector with optional Variable Lifeline scope timeline. */
export function CodeAnatomy({ title, code, parts, lifelines }: CodeAnatomyProps) {
  const [selectedId, setSelectedId] = useState(parts[0]?.id ?? "");
  const titleId = useId();
  const lines = code.split("\n");
  const totalLines = Math.max(lines.length, 1);
  const active = parts.find((p) => p.id === selectedId) ?? parts[0];

  return (
    <section
      data-slot="code-anatomy"
      aria-labelledby={titleId}
      className="not-prose @container my-6 grid min-w-0 grid-cols-1 gap-4 rounded-[12px] border border-hairline bg-surface p-4"
    >
      <h3 id={titleId} className="text-base font-medium text-ink-primary">
        {title}
      </h3>

      <div className="min-w-0 overflow-x-auto rounded-[8px] border border-hairline bg-deepest p-3 font-mono text-xs leading-6 [font-variant-ligatures:none]">
        {lines.map((line, idx) => {
          const lineNo = idx + 1;
          const highlighted = active?.line === lineNo;
          return (
            <div
              key={`L${lineNo}`}
              data-highlighted={highlighted || undefined}
              className={`flex gap-3 rounded-[4px] px-2 ${highlighted ? "bg-tint text-ink-primary" : "text-ink-secondary"}`}
            >
              <span className="w-6 shrink-0 select-none text-right text-ink-muted tabular-nums">
                {lineNo}
              </span>
              <span className="whitespace-pre">{line || " "}</span>
            </div>
          );
        })}
      </div>

      {parts.length > 0 && (
        <fieldset className="flex flex-wrap gap-2" aria-label="เลือกส่วนประกอบของโค้ด">
          <legend className="sr-only">เลือกส่วนประกอบของโค้ด</legend>
          {parts.map((part) => {
            const selected = part.id === active?.id;
            return (
              <button
                key={part.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedId(part.id)}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-[8px] border px-3 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none ${
                  selected
                    ? "border-accent bg-tint text-ink-primary"
                    : "border-hairline bg-canvas text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {part.token}
              </button>
            );
          })}
        </fieldset>
      )}

      {active && (
        <div role="status" className="grid gap-1 rounded-[8px] border border-hairline bg-canvas p-3 text-sm leading-6">
          <p className="flex flex-wrap items-baseline gap-2">
            <code className="font-mono text-xs text-link">{active.token}</code>
            <span className="font-medium text-ink-primary">{active.roleTh}</span>
            {active.line !== undefined && (
              <span className="font-mono text-xs text-ink-muted tabular-nums">บรรทัด {active.line}</span>
            )}
          </p>
          <p className="text-ink-secondary">{active.detailTh}</p>
        </div>
      )}

      {lifelines && lifelines.length > 0 && (
        <div className="grid gap-2 border-t border-hairline pt-3" data-slot="variable-lifelines">
          <h4 className="text-sm font-medium text-ink-primary">ช่วงอายุของตัวแปร (Variable Lifeline)</h4>
          <ul className="grid gap-2">
            {lifelines.map((life) => {
              const start = Math.max(1, Math.min(totalLines, life.bornLine));
              const end = Math.max(start, Math.min(totalLines, life.endLine));
              const leftPct = ((start - 1) / totalLines) * 100;
              const widthPct = Math.max(8, ((end - start + 1) / totalLines) * 100);
              return (
                <li key={`${life.name}-${life.bornLine}-${life.endLine}`} className="grid gap-1 text-xs">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-mono font-medium text-ink-primary">{life.name}</span>
                    <span className="text-ink-muted tabular-nums">
                      {life.storage ? `${STORAGE_LABEL[life.storage]} · ` : ""}
                      {life.scopeTh} (บรรทัด {start} ถึง {end})
                    </span>
                  </div>
                  <div className="relative h-3 overflow-hidden rounded-[4px] bg-deepest">
                    <div
                      className="absolute inset-y-0 rounded-[4px] bg-accent"
                      style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
