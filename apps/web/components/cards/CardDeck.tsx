"use client";

import type { Card } from "@cp/curriculum-schema";
import { useEffect, useState } from "react";
import type { CardLesson } from "@/lib/curriculum";
import { type CardProgress, learnerStore } from "@/lib/db";
import { SpecCard } from "./SpecCard";

const DAY_MS = 24 * 60 * 60 * 1000;

function dueLabel(progress: CardProgress, now: number) {
  const wait = progress.dueAt - now;
  const when = wait <= 0 ? "ถึงรอบทบทวนแล้ว" : wait < DAY_MS ? "ทบทวนอีกไม่ถึงวัน" : `ทบทวนอีก ${Math.ceil(wait / DAY_MS)} วัน`;
  return `กล่อง ${progress.box}/5 · ${when}`;
}

/** Tab names short enough for a phone; a track without one shows its full title. */
const TRACK_TAB: Record<string, string> = { "university-c": "ภาษา C", iot: "ESP32 IoT", "nu-303203": "แล็บ ม.น. 303203" };

export interface CardDeckProps {
  cards: Card[];
  /** The lessons that unlock each card, so a locked one can lead there. */
  lessons?: readonly CardLesson[];
  tracks?: readonly { id: string; titleTh: string }[];
}

/**
 * The collection plus a Leitner review deck in Dexie. Answering flips the card with a flat 200 ms
 * cross-fade (no 3D turn), then "remembered" moves it up a box and "again" sends it to box 1.
 */
export function CardDeck({ cards, lessons = [], tracks = [] }: CardDeckProps) {
  const [owned, setOwned] = useState<Map<string, CardProgress> | null>(null);
  const [now, setNow] = useState(0);
  /** "all", "unlocked" or a track id. */
  const [filter, setFilter] = useState("all");
  const [flipped, setFlipped] = useState(false);
  const [storage, setStorage] = useState<"indexeddb" | "memory">("indexeddb");

  useEffect(() => {
    const store = learnerStore();
    void store.cards().then((rows) => {
      setOwned(new Map(rows.map((row) => [row.id, row])));
      setNow(Date.now());
      setStorage(store.status());
    });
  }, []);

  const due = owned
    ? cards
        .filter((card) => (owned.get(card.id)?.dueAt ?? Number.POSITIVE_INFINITY) <= now)
        .sort((a, b) => (owned.get(a.id)?.dueAt ?? 0) - (owned.get(b.id)?.dueAt ?? 0))
    : [];
  const current = due[0];
  const filters = [
    { id: "all", label: "ทั้งหมด" },
    ...tracks.map(({ id, titleTh }) => ({ id, label: TRACK_TAB[id] ?? titleTh })),
    { id: "unlocked", label: "ปลดล็อกแล้ว" },
  ];
  const shown = cards.filter((card) =>
    filter === "unlocked" ? owned?.has(card.id) : filter === "all" || card.trackIds.includes(filter),
  );
  /** The lesson that opens a card: the one in the track on show, else the one of the card's own stage. */
  const lessonOf = (card: Card) => {
    const opens = lessons.filter((l) => l.cardId === card.id);
    return opens.find((l) => l.trackId === filter) ?? opens.find((l) => l.stageNumber === card.stageNumber);
  };

  async function answer(remembered: boolean) {
    if (!current || !owned) return;
    const next = await learnerStore().reviewCard(current.id, remembered);
    if (next) setOwned(new Map(owned).set(next.id, next));
    setNow(Date.now());
    setFlipped(false);
  }

  const face = "col-start-1 row-start-1 grid content-start gap-3 transition-[opacity,transform] duration-200 ease-workbench motion-reduce:transition-none";
  const action =
    "inline-flex min-h-11 items-center rounded-[8px] px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.98] md:min-h-10";

  return (
    <div className="grid gap-8">
      <section aria-labelledby="review-title" className="grid gap-3 rounded-[16px] border border-hairline bg-surface p-4 md:p-6">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 id="review-title" className="text-lg font-medium">
            ทบทวนวันนี้
          </h2>
          <p className="font-mono text-xs tabular-nums text-ink-muted" aria-live="polite">
            {owned ? `ถึงรอบ ${due.length} ใบ · สะสม ${owned.size}/${cards.length} ใบ` : "กำลังโหลดคลัง"}
          </p>
        </div>
        {storage === "memory" && (
          <p role="status" className="text-sm text-warn">
            เบราว์เซอร์นี้ไม่ให้บันทึกลงเครื่อง ผลการทบทวนรอบนี้จะหายเมื่อปิดแท็บ
          </p>
        )}
        {owned && !current && (
          <p className="text-sm text-ink-secondary">
            {owned.size
              ? "วันนี้ทบทวนครบทุกใบที่ถึงรอบแล้ว ใบไหนจะกลับมาเมื่อไรขึ้นกับกล่องของใบนั้น"
              : "ยังไม่มีการ์ดในคลัง ผ่านชุดตรวจของด่านไหนก็ได้ แล้วการ์ดใบแรกจะเข้ามาเอง"}
          </p>
        )}
        {current && (
          <div className="grid">
            <div className={`${face} ${flipped ? "pointer-events-none -translate-y-2 opacity-0" : ""}`} aria-hidden={flipped}>
              <p className="font-mono text-xs text-ink-muted">{current.id}</p>
              <p className="text-base">{current.review.questionTh}</p>
              <button
                type="button"
                onClick={() => setFlipped(true)}
                disabled={flipped}
                className={`${action} justify-self-start bg-ink-primary text-canvas hover:bg-ink-secondary`}
              >
                เปิดคำตอบ
              </button>
            </div>
            <div className={`${face} ${flipped ? "" : "pointer-events-none translate-y-2 opacity-0"}`} aria-hidden={!flipped}>
              <p className="font-mono text-xs text-ink-muted">{current.titleTh}</p>
              <p className="text-base">{current.review.answerTh}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void answer(true)}
                  disabled={!flipped}
                  className={`${action} bg-ink-primary text-canvas hover:bg-ink-secondary`}
                >
                  จำได้แม่น
                </button>
                <button
                  type="button"
                  onClick={() => void answer(false)}
                  disabled={!flipped}
                  className={`${action} border border-hairline-strong hover:bg-raised`}
                >
                  ทบทวนอีกครั้ง
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="collection-title" className="grid gap-4">
        <h2 id="collection-title" className="text-lg font-medium">
          คลังการ์ดดาต้าชีต
        </h2>
        <fieldset className="flex flex-wrap gap-1">
          <legend className="sr-only">กรองการ์ด</legend>
          {filters.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              className={`${action} text-ink-secondary hover:text-ink-primary aria-pressed:bg-raised aria-pressed:text-ink-primary`}
            >
              {label}
            </button>
          ))}
        </fieldset>
        <p className="sr-only" aria-live="polite">
          แสดง {shown.length} จาก {cards.length} ใบ
        </p>
        {owned && shown.length === 0 && (
          <p className="text-sm text-ink-secondary">
            ยังไม่มีการ์ดที่ปลดล็อก กดทั้งหมดเพื่อดูว่าแต่ละใบอยู่ด่านไหน แล้วไปผ่านชุดตรวจของด่านนั้น
          </p>
        )}
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((card) => {
            const progress = owned?.get(card.id);
            return (
              // The target of every /cards#<CARD-ID> link; the margin keeps the Pin-1 notch in view.
              <li key={card.id} id={card.id} className="scroll-mt-4">
                <SpecCard
                  card={card}
                  unlocked={Boolean(progress)}
                  meta={progress && dueLabel(progress, now)}
                  lesson={lessonOf(card)}
                />
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
