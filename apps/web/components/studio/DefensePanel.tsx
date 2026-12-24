"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import type { ClientLesson } from "./types";

export interface DefenseGradeView {
  scores: { conceptual_accuracy: number; edge_case_awareness: number; terminology_clarity: number };
  total: number;
  passed: boolean;
  needsProbe: boolean;
}

type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "graded"; grade: DefenseGradeView }
  | { kind: "unavailable"; reason: string }
  | { kind: "error" };

const REASON_TH: Record<string, string> = {
  "missing-key": "เซิร์ฟเวอร์นี้ยังไม่ได้ตั้งค่าคีย์ Google AI Studio",
  "rate-limited": "ส่งถี่เกินโควตาชั่วคราว",
  unavailable: "ระบบตรวจออฟไลน์หรือมีผู้ใช้มากเกินไป",
};

export interface DefensePanelProps {
  defense: ClientLesson["layers"]["professorDefense"];
  initialDraft: string;
  onDraft: (text: string) => void;
  /** Resolves with the grade, or the 503 reason when grading is unavailable. */
  onSubmit: (explanation: string) => Promise<DefenseGradeView | { unavailable: string }>;
  onClose: () => void;
}

/**
 * Professor Defense (Feynman): the learner explains the concept back; gemini-decision-1 scores
 * three rubric axes on the server. A failed or unavailable grading never clears the explanation.
 */
export function DefensePanel({ defense, initialDraft, onDraft, onSubmit, onClose }: DefensePanelProps) {
  const [draft, setDraft] = useState(initialDraft);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();

  useEffect(() => heading.current?.focus(), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const sent = draft.trim();
    if (!sent || status.kind === "sending") return;
    setStatus({ kind: "sending" });
    try {
      const result = await onSubmit(sent);
      if ("unavailable" in result) setStatus({ kind: "unavailable", reason: result.unavailable });
      else setStatus({ kind: "graded", grade: result });
    } catch {
      setStatus({ kind: "error" });
    }
  }

  const { probeQuestions: probe, rubricWeights: max } = defense;
  return (
    <section aria-labelledby={`${id}-h`} className="grid grid-cols-1 gap-3 rounded-[12px] border border-accent bg-surface p-4">
      <h2 id={`${id}-h`} ref={heading} tabIndex={-1} className="text-lg font-medium outline-none">
        Professor Defense: อธิบายกลับให้เจ้ากบฟัง
      </h2>
      <p className="text-sm">{defense.challengePromptTh}</p>
      <ol className="grid list-decimal gap-1 pl-5 text-sm text-ink-secondary">
        <li>{probe.whyQuestionTh}</li>
        <li>{probe.edgeCaseProbeTh}</li>
        <li>{probe.memoryTraceProbeTh}</li>
      </ol>
      <form onSubmit={submit} className="grid gap-2">
        <label htmlFor={`${id}-text`} className="text-sm font-medium">
          คำอธิบายของคุณ
        </label>
        <textarea
          id={`${id}-text`}
          name="defense-explanation"
          rows={6}
          value={draft}
          maxLength={8000}
          onChange={(event) => {
            setDraft(event.target.value);
            onDraft(event.target.value);
          }}
          className="rounded-[8px] border border-hairline bg-canvas p-3 text-sm leading-[22px] focus-visible:outline-2 focus-visible:outline-accent"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={!draft.trim() || status.kind === "sending"}
            className="inline-flex min-h-11 items-center rounded-[8px] bg-ink-primary px-3 text-sm font-medium text-canvas transition-colors duration-150 hover:bg-ink-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60 active:scale-[0.98] md:min-h-10"
          >
            {status.kind === "sending" ? "กำลังให้คะแนน" : "ส่งให้ตรวจ"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center rounded-[8px] border border-hairline-strong px-3 text-sm font-medium transition-colors duration-150 hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent md:min-h-10"
          >
            จบการสอบ
          </button>
        </div>
      </form>
      <div role="status" aria-live="polite" className="text-sm">
        {status.kind === "graded" && (
          <div className="grid gap-1">
            <p className={status.grade.passed ? "text-pass" : "text-warn"}>
              {status.grade.needsProbe
                ? "เจ้ากบยังไม่แน่ใจ ตอบคำถามข้อ 2 หรือ 3 เพิ่มแล้วส่งอีกครั้ง"
                : status.grade.passed
                  ? `ผ่าน ได้ตราประทับ Professor Defense (${status.grade.total}/10)`
                  : `ยังไม่ผ่าน (${status.grade.total}/10 ต้องได้อย่างน้อย ${max.passingScore})`}
            </p>
            <p className="font-mono text-xs tabular-nums text-ink-secondary">
              แนวคิด {status.grade.scores.conceptual_accuracy}/{max.conceptualAccuracyMax} · กรณีขอบ{" "}
              {status.grade.scores.edge_case_awareness}/{max.edgeCaseAwarenessMax} · ศัพท์{" "}
              {status.grade.scores.terminology_clarity}/{max.terminologyClarityMax}
            </p>
          </div>
        )}
        {status.kind === "unavailable" && (
          <p className="text-warn">
            ตอนนี้ให้คะแนนอัตโนมัติไม่ได้: {REASON_TH[status.reason] ?? status.reason} คำอธิบายยังอยู่ครบ ส่งใหม่ได้ภายหลัง
          </p>
        )}
        {status.kind === "error" && <p className="text-danger">ส่งไม่สำเร็จ คำอธิบายยังอยู่ ลองส่งอีกครั้ง</p>}
      </div>
    </section>
  );
}
