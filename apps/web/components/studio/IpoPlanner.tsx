"use client";

import { RotateCcwIcon } from "lucide-react";
import { useId, useState } from "react";

export type IpoBucket = "input" | "process" | "output";

export interface IpoItem {
  id: string;
  labelTh: string;
  bucket: IpoBucket;
  reasonTh?: string;
}

export interface IpoPlannerProps {
  title: string;
  promptTh: string;
  items: readonly IpoItem[];
}

const BUCKETS: readonly { id: IpoBucket; label: string }[] = [
  { id: "input", label: "Input" },
  { id: "process", label: "Process" },
  { id: "output", label: "Output" },
];

/** Interactive Input -> Process -> Output decomposition trainer MDX primitive. */
export function IpoPlanner({ title, promptTh, items }: IpoPlannerProps) {
  const [picks, setPicks] = useState<Record<string, IpoBucket>>({});
  const [checked, setChecked] = useState(false);
  const titleId = useId();
  if (!items.length) return null;

  const answered = items.filter((item) => picks[item.id] !== undefined).length;
  const correct = items.filter((item) => picks[item.id] === item.bucket).length;

  function choose(id: string, bucket: IpoBucket) {
    setPicks((prev) => ({ ...prev, [id]: bucket }));
    setChecked(false);
  }

  function reset() {
    setPicks({});
    setChecked(false);
  }

  return (
    <section
      data-slot="ipo-planner"
      aria-labelledby={titleId}
      className="not-prose @container my-6 grid min-w-0 grid-cols-1 gap-4 rounded-[12px] border border-hairline bg-surface p-4"
    >
      <header className="grid gap-1">
        <h3 id={titleId} className="text-base font-medium text-ink-primary">
          {title}
        </h3>
        <p className="text-sm leading-6 text-ink-secondary">{promptTh}</p>
      </header>

      <ul className="grid divide-y divide-hairline border-y border-hairline">
        {items.map((item) => {
          const picked = picks[item.id];
          const isRight = checked && picked === item.bucket;
          const isWrong = checked && picked !== item.bucket;
          return (
            <li key={item.id} className="grid gap-2 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-ink-primary">{item.labelTh}</span>
                {checked && (
                  <span className={`font-mono text-xs ${isRight ? "text-pass" : "text-danger"}`}>
                    {isRight ? "ถูกต้อง" : `ควรเป็น ${item.bucket.toUpperCase()}`}
                  </span>
                )}
              </div>
              <fieldset className="flex flex-wrap gap-2" aria-label={`จำแนก ${item.labelTh}`}>
                <legend className="sr-only">จำแนก {item.labelTh}</legend>
                {BUCKETS.map((bucket) => {
                  const selected = picked === bucket.id;
                  return (
                    <button
                      key={bucket.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => choose(item.id, bucket.id)}
                      className={`inline-flex min-h-11 min-w-11 flex-1 items-center justify-center rounded-[8px] border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none ${
                        selected
                          ? "border-accent bg-tint text-ink-primary"
                          : "border-hairline bg-canvas text-ink-secondary hover:text-ink-primary"
                      }`}
                    >
                      {bucket.label}
                    </button>
                  );
                })}
              </fieldset>
              {isWrong && item.reasonTh && (
                <p className="text-xs leading-5 text-ink-secondary">{item.reasonTh}</p>
              )}
              {isRight && item.reasonTh && (
                <p className="text-xs leading-5 text-ink-muted">{item.reasonTh}</p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setChecked(true)}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[8px] bg-ink-primary px-4 text-sm font-medium text-canvas transition-colors duration-150 hover:bg-ink-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
        >
          ตรวจแผน IPO
        </button>
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[8px] border border-hairline-strong bg-raised px-3 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:border-accent hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none"
        >
          <RotateCcwIcon size={16} strokeWidth={1.5} aria-hidden />
          เริ่มใหม่
        </button>
      </div>

      <p role="status" className="rounded-[8px] bg-raised p-3 text-sm leading-6 text-ink-primary tabular-nums">
        {checked
          ? `ได้ ${correct}/${items.length} รายการ${correct === items.length ? " แยก Input, Process และ Output ครบถูกต้อง" : " ลองตรวจคำอธิบายรายการที่ยังไม่ตรงแล้วจัดใหม่อีกครั้ง"}`
          : `เลือกแล้ว ${answered}/${items.length} รายการ กดตรวจแผน IPO เมื่อจัดครบ`}
      </p>
    </section>
  );
}
