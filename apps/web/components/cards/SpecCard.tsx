import type { Card } from "@cp/curriculum-schema";
import { LockIcon } from "lucide-react";
import Link from "next/link";
import { CORE_DIAGRAMS } from "./SpecCardDiagramsCore";
import { HARDWARE_DIAGRAMS } from "./SpecCardDiagramsHardware";
import { PROTOCOL_DIAGRAMS } from "./SpecCardDiagramsProtocol";
import { type Diagram, fallback } from "./SpecCardSvg";

/** One drawing per catalog card, keyed by id. Cards without one fall back to visualKind. */
const DIAGRAMS: Record<string, Diagram> = {
  ...CORE_DIAGRAMS,
  ...HARDWARE_DIAGRAMS,
  ...PROTOCOL_DIAGRAMS,
};

export interface SpecCardProps {
  card: Card;
  unlocked: boolean;
  /** e.g. "กล่อง 2/5 · ทบทวนอีก 3 วัน" */
  meta?: string;
  /** The lesson whose checks open this card; a locked card links to it. */
  lesson?: { href: string; stageNumber: number };
}

/** IC-Datasheet spec card (DESIGN_SYSTEM.md §3.1): Pin-1 notch and catalog id, evidence tag, diagram. */
export function SpecCard({ card, unlocked, meta, lesson }: SpecCardProps) {
  const diagram = DIAGRAMS[card.id] ?? fallback(card);
  const titleId = `${card.id}-diagram`;
  // A track may open a card at another stage than the card's own.
  const stage = lesson?.stageNumber ?? card.stageNumber;
  return (
    <article
      aria-label={`${card.titleTh} (${unlocked ? "ปลดล็อกแล้ว" : "ยังล็อก"})`}
      className="relative grid h-full content-start gap-3 rounded-[12px] border border-hairline bg-surface p-4"
    >
      <span aria-hidden="true" className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rounded-full border border-hairline bg-canvas" />
      <header className="flex items-center gap-2">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-ink-muted" />
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink-muted">{card.id}</span>
        <span className="font-mono text-xs text-warn">
          <span className="sr-only">หลักฐานระดับ </span>
          {card.evidenceTier}
        </span>
      </header>
      <figure className={`grid gap-2 ${unlocked ? "" : "opacity-70"}`} data-diagram={DIAGRAMS[card.id] ? card.id : `fallback:${card.visualKind}`}>
        <svg viewBox="0 0 240 120" role="img" aria-labelledby={titleId} className="w-full rounded-[4px] bg-canvas font-mono [font-variant-ligatures:none]">
          <title id={titleId}>{diagram.altTh}</title>
          {diagram.body}
        </svg>
        <figcaption className="font-mono text-xs leading-5 text-ink-secondary">{diagram.spec}</figcaption>
      </figure>
      <div className="grid gap-1">
        <h3 className="text-lg leading-7 font-medium">{card.titleTh}</h3>
        <p className="font-mono text-xs text-ink-muted">
          {card.titleEn} · Stage {stage}
        </p>
      </div>
      {unlocked ? (
        <details className="text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center rounded-[8px] text-ink-secondary focus-visible:outline-2 focus-visible:outline-accent md:min-h-8">
            อ่านสรุปแบบดาต้าชีต
          </summary>
          <p className="mt-2 leading-[22px]">{card.summaryTh}</p>
        </details>
      ) : (
        <div className="grid gap-1">
          <p className="flex items-center gap-2 text-sm text-ink-secondary">
            <LockIcon size={16} strokeWidth={1.5} aria-hidden />
            ผ่านชุดตรวจของ Stage {stage} แล้วการ์ดใบนี้จะเปิดให้อ่าน
          </p>
          {lesson && (
            <Link
              href={lesson.href}
              className="inline-flex min-h-11 items-center justify-self-start text-sm font-medium text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent md:min-h-8"
            >
              ไปด่าน Stage {stage} →
            </Link>
          )}
        </div>
      )}
      {meta && <p className="font-mono text-xs tabular-nums text-ink-muted">{meta}</p>}
    </article>
  );
}
