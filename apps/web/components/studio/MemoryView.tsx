"use client";

import type { RunResult, VariableSnapshot } from "@cp/code-runner";
import { type ReactNode, useState } from "react";

const hex = (byte: number) => byte.toString(16).toUpperCase().padStart(2, "0");
const printable = (byte: number) => (byte >= 32 && byte < 127 ? String.fromCharCode(byte) : "·");

/** Bytes as hex, ASCII and, for values of 4 bytes or less, the bit pattern (little-endian, MSB first). */
function Bytes({ v, bits }: { v: VariableSnapshot; bits: boolean }) {
  if (!v.bytes) return <span className="text-ink-muted">ยังไม่ถูกเขียน</span>;
  const msbFirst = [...v.bytes].reverse();
  return (
    <span className="grid gap-1">
      <span className="font-mono text-xs tabular-nums">
        {v.bytes.map(hex).join(" ")}
        {v.type.includes("char") && (
          <span className="ml-2 text-ink-muted">“{v.bytes.map(printable).join("")}”</span>
        )}
      </span>
      {bits && v.size <= 4 && (
        <span className="sr-only">
          บิตจากสูงไปต่ำ {msbFirst.map((byte) => byte.toString(2).padStart(8, "0")).join(" ")}
        </span>
      )}
      {bits && v.size <= 4 && (
        <span className="flex flex-wrap gap-px font-mono text-xs" aria-hidden="true">
          {msbFirst
            .flatMap((byte) => byte.toString(2).padStart(8, "0").split(""))
            .map((bit, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: a bit's position is its identity
                key={i}
                className={`inline-flex h-5 w-4 items-center justify-center rounded-[2px] ${bit === "1" ? "bg-v-high text-surface" : "bg-raised text-v-low"} ${i % 8 === 7 ? "mr-1" : ""}`}
              >
                {bit}
              </span>
            ))}
        </span>
      )}
    </span>
  );
}

function Variables({ title, vars, bits }: { title: string; vars: VariableSnapshot[]; bits: boolean }) {
  if (!vars.length) return null;
  const rows = (list: VariableSnapshot[], depth: number): ReactNode[] =>
    list.flatMap((v) => [
      <tr key={`${depth}-${v.name}-${v.offset ?? ""}`} className="border-t border-hairline-subtle align-top">
        <th scope="row" className="py-2 pr-3 text-left font-mono text-xs font-medium" style={{ paddingLeft: depth * 12 }}>
          {v.name}
          {v.offset !== undefined && <span className="ml-1 text-ink-muted">+{v.offset}</span>}
        </th>
        <td className="py-2 pr-3 font-mono text-xs text-ink-secondary">
          {v.type} · {v.size} B
        </td>
        <td className="py-2 pr-3 font-mono text-xs">{v.value}</td>
        <td className="py-2">
          <Bytes v={v} bits={bits} />
        </td>
      </tr>,
      ...rows(v.children ?? [], depth + 1),
    ]);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] text-sm">
        <caption className="pb-2 text-left text-xs text-ink-muted">{title}</caption>
        <thead className="sr-only">
          <tr>
            <th>ชื่อ</th>
            <th>ชนิดและขนาด</th>
            <th>ค่า</th>
            <th>ไบต์</th>
          </tr>
        </thead>
        <tbody>{rows(vars, 0)}</tbody>
      </table>
    </div>
  );
}

/**
 * Steps through a run's memory snapshots: the line, the call stack with each frame's locals, the
 * globals, every value's bytes, ASCII and (with `bits`) the bit pattern of the Bitwise Trace.
 */
export function MemoryView({ result, bits = false }: { result: RunResult | null; bits?: boolean }) {
  const [at, setAt] = useState(0);
  const total = result?.memorySnapshots.length ?? 0;
  if (!result || !total)
    return <p className="text-sm text-ink-secondary">กดรัน (Ctrl/Cmd + Enter) แล้วร่องรอยหน่วยความจำจะขึ้นที่นี่</p>;
  const index = Math.min(at, total - 1);
  const snapshot = result.memorySnapshots[index];
  const step = result.steps[index];
  if (!snapshot) return null;
  return (
    <div className="grid gap-4">
      <label className="grid gap-2 text-sm">
        <span className="flex flex-wrap items-baseline gap-x-3 font-mono text-xs tabular-nums text-ink-secondary">
          <span>
            ขั้น {index + 1}/{total}
          </span>
          {step && (
            <span className="rounded-[4px] border border-hairline px-2 text-ink-primary">
              บรรทัด {step.line} · {step.function}()
            </span>
          )}
          {step && step.clockMs > 0 && <span>millis {step.clockMs}</span>}
        </span>
        <input
          type="range"
          min={0}
          max={total - 1}
          value={index}
          onChange={(event) => setAt(Number(event.target.value))}
          className="h-11 w-full accent-[var(--color-accent-primary)]"
        />
      </label>
      <section aria-label="Call stack" className="grid gap-3">
        {[...snapshot.callStack].reverse().map((frame, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: frames are positional in the stack
            key={i}
            className={`rounded-[8px] border p-3 ${i === 0 ? "border-accent bg-tint" : "border-hairline"}`}
          >
            <p className="mb-2 font-mono text-xs">
              {frame.function}() <span className="text-ink-muted">บรรทัด {frame.line}</span>
            </p>
            <Variables title="ตัวแปรในเฟรม" vars={frame.locals} bits={bits} />
          </div>
        ))}
      </section>
      <Variables title="ตัวแปร global" vars={snapshot.globals} bits={bits} />
    </div>
  );
}
