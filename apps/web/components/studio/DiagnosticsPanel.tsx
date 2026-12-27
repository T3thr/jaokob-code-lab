"use client";

import type { RunResult } from "@cp/code-runner";
import { ChevronDownIcon } from "lucide-react";
import { diagnoseDiagnostic, type ScaffoldingBand } from "@/lib/error-doctor";

export interface DiagnosticsPanelProps {
  result: RunResult | null;
  band: ScaffoldingBand;
}

/**
 * Renders raw compiler/runtime diagnostics (`ul[aria-label="ข้อความจากตัวแปลภาษา"]`) first,
 * followed by the 3-part Thai Compiler Doctor (expanded on Stage -1..2, collapsed on Stage 3+).
 */
export function DiagnosticsPanel({ result, band }: DiagnosticsPanelProps) {
  // Stopping a program is the learner's own choice, not a message from the compiler.
  const messages = result?.diagnostics.filter(({ code }) => code !== "cancelled") ?? [];
  if (!messages.length) return null;

  const seen = new Set<string>();
  const explained = messages.flatMap((d) => {
    const key = `${d.code}:${d.line}:${d.message}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ key, item: d, doc: diagnoseDiagnostic(d) }];
  });

  const countByKey = new Map<string, number>();
  const keyedMessages = messages.map((d) => {
    const base = `${d.file ?? ""}:${d.line}:${d.column}:${d.severity}:${d.code}:${d.message}`;
    const n = (countByKey.get(base) ?? 0) + 1;
    countByKey.set(base, n);
    return { key: `${base}#${n}`, d };
  });

  const doctorBody = (
    <div className="grid gap-3 pt-2">
      {explained.map(({ key, item, doc }) => (
        <article
          key={key}
          data-doctor-code={doc.code}
          className="grid gap-2 rounded-[8px] border border-hairline bg-canvas p-3 text-xs leading-5"
        >
          <p className="font-mono text-ink-muted">
            {item.line > 0 ? `บรรทัด ${item.line} · ` : ""}
            {item.code}
          </p>
          <dl className="grid gap-1">
            <div>
              <dt className="font-medium text-ink-primary">เกิดอะไรขึ้น</dt>
              <dd className="text-ink-secondary">{doc.whatHappenedTh}</dd>
            </div>
            <div>
              <dt className="font-medium text-ink-primary">ทำไมเครื่องถึงงง</dt>
              <dd className="text-ink-secondary">{doc.whyMachineConfusedTh}</dd>
            </div>
            <div>
              <dt className="font-medium text-ink-primary">ลองตรวจ 2 จุดนี้</dt>
              <dd>
                <ol className="list-decimal pl-4 text-ink-secondary">
                  <li>{doc.twoChecksTh[0]}</li>
                  <li>{doc.twoChecksTh[1]}</li>
                </ol>
              </dd>
            </div>
          </dl>
        </article>
      ))}
    </div>
  );

  return (
    <div className="grid gap-2">
      <ul className="grid gap-1 font-mono text-xs" aria-label="ข้อความจากตัวแปลภาษา">
        {keyedMessages.map(({ key, d }) => (
          <li
            key={key}
            className={d.severity === "error" ? "text-danger" : "text-warn"}
          >
            {d.line > 0 ? `${d.file ? `${d.file}:` : ""}บรรทัด ${d.line}:${d.column} ` : ""}
            {d.severity} · {d.message}
          </li>
        ))}
      </ul>
      {band === "full" ? (
        <section
          data-slot="compiler-doctor"
          data-band="full"
          aria-label="คำอธิบายจากหมอโค้ดภาษาไทย"
          className="grid gap-1 rounded-[8px] border border-hairline bg-surface p-3"
        >
          <h4 className="text-xs font-medium text-ink-primary">
            คำอธิบายจากหมอโค้ดภาษาไทย ({explained.length} รายการ)
          </h4>
          {doctorBody}
        </section>
      ) : (
        <details
          data-slot="compiler-doctor"
          data-band={band}
          className="group rounded-[8px] border border-hairline bg-surface px-3 py-1"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent motion-reduce:transition-none md:min-h-9 [&::-webkit-details-marker]:hidden">
            <ChevronDownIcon
              size={16}
              strokeWidth={1.5}
              aria-hidden
              className="shrink-0 text-ink-muted transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
            />
            <span>คำอธิบายจากหมอโค้ดภาษาไทย ({explained.length} รายการ)</span>
          </summary>
          <div className="pb-2">{doctorBody}</div>
        </details>
      )}
    </div>
  );
}
