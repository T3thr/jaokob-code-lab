"use client";

import { ArrowDownIcon, ArrowUpIcon, CheckIcon, ChevronDownIcon, GripVerticalIcon } from "lucide-react";
import {
  createContext,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { ClientLesson } from "./types";

type Warmup = ClientLesson["primmWarmup"];

/** Collapse whitespace and case so "Hello ,  World" and "hello, world" compare equal. */
const normalize = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

/** Same order on server and client (no Math.random during render): a seeded Fisher–Yates. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  let state = [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  // A shuffle that lands on the answer teaches nothing: rotate it by one.
  if (out.every((item, i) => item === items[i]) && out.length > 1) out.push(out.shift() as T);
  return out;
}

const control =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[8px] px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent active:scale-[0.98] md:min-h-9";
const secondary = `${control} justify-self-start border border-hairline-strong bg-raised hover:border-accent disabled:opacity-60`;

/** Predict (PRIMM): the learner commits a guess before the real output and its reason appear. */
function Predict({ predict, onDone }: { predict: Warmup["predict"]; onDone: () => void }) {
  const [guess, setGuess] = useState("");
  const [revealed, setRevealed] = useState(false);
  const id = useId();
  const match = normalize(guess) === normalize(predict.expectedAnswer);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      <p className="text-sm leading-6 text-ink-secondary">อ่านโค้ดชุดนี้ให้จบ แล้วลองทายผลลัพธ์ก่อนกดรันจริง</p>
      <pre className="overflow-x-auto rounded-[8px] bg-deepest p-3 font-mono text-sm">{predict.code}</pre>
      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!guess.trim()) return;
          setRevealed(true);
          onDone();
        }}
      >
        <label htmlFor={`${id}-guess`} className="text-sm leading-6">
          {predict.questionTh}
        </label>
        <textarea
          id={`${id}-guess`}
          name="predict-guess"
          rows={2}
          value={guess}
          onChange={(event) => setGuess(event.target.value)}
          className="rounded-[8px] border border-hairline bg-surface p-3 font-mono text-sm focus-visible:outline-2 focus-visible:outline-accent"
        />
        <button type="submit" disabled={!guess.trim()} className={secondary}>
          ส่งคำทาย แล้วดูผลจริง
        </button>
      </form>
      {revealed && (
        <div role="status" className="grid gap-2 rounded-[8px] bg-raised p-3 text-sm leading-6">
          <p className={match ? "text-pass" : "text-warn"}>
            {match ? "ทายตรงกับผลจริง" : "ยังไม่ตรง ลองอ่านเหตุผลด้านล่าง แล้วไล่โค้ดทีละบรรทัดอีกรอบ"}
          </p>
          <p>
            ผลจริง: <code className="font-mono">{predict.expectedAnswer}</code>
          </p>
          <p className="text-ink-secondary">{predict.explanationTh}</p>
        </div>
      )}
    </div>
  );
}

/**
 * Parsons puzzle: reorder shuffled lines by drag and drop, or from the keyboard with the move
 * buttons (each 44 px on touch). Lines compare by text, so equal lines may swap places.
 */
export function Parsons({
  parsons,
  seed,
  onSolved,
}: {
  parsons: NonNullable<Warmup["parsons"]>;
  seed: string;
  onSolved: () => void;
}) {
  const [lines, setLines] = useState(() =>
    seededShuffle(
      parsons.solutionLines.map((text, i) => ({ key: `${i}`, text })),
      seed,
    ),
  );
  const [result, setResult] = useState<boolean[] | null>(null);
  const [announce, setAnnounce] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const id = useId();

  function move(from: number, to: number, focus = true) {
    if (to < 0 || to >= lines.length || from === to) return;
    const next = [...lines];
    const [line] = next.splice(from, 1);
    if (!line) return;
    next.splice(to, 0, line);
    setLines(next);
    setResult(null);
    setAnnounce(`ย้ายบรรทัด "${line.text.trim()}" ไปลำดับที่ ${to + 1} จาก ${next.length}`);
    if (focus)
      requestAnimationFrame(() =>
        document.getElementById(`${id}-${line.key}-${to < from ? "up" : "down"}`)?.focus(),
      );
  }

  function check() {
    const marks = lines.map((line, i) => line.text === parsons.solutionLines[i]);
    setResult(marks);
    const solved = marks.every(Boolean);
    setAnnounce(solved ? "เรียงถูกทุกบรรทัด" : `ถูก ${marks.filter(Boolean).length} จาก ${marks.length} บรรทัด`);
    if (solved) onSolved();
  }

  const drop = (event: DragEvent, to: number) => {
    event.preventDefault();
    if (dragging !== null) move(dragging, to, false);
    setDragging(null);
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      <p className="text-sm leading-6 text-ink-secondary">{parsons.promptTh}</p>
      <ol className="grid min-w-0 grid-cols-1 gap-1" aria-describedby={`${id}-help`}>
        {lines.map((line, i) => (
          <li
            key={line.key}
            draggable
            onDragStart={() => setDragging(i)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => drop(event, i)}
            className={`flex min-h-11 min-w-0 items-center gap-2 rounded-[8px] border bg-surface pl-2 ${
              result ? (result[i] ? "border-pass" : "border-danger") : "border-hairline"
            } ${dragging === i ? "opacity-60" : ""}`}
          >
            <GripVerticalIcon size={16} strokeWidth={1.5} aria-hidden className="shrink-0 cursor-grab text-ink-muted" />
            <code className="min-w-0 flex-1 overflow-x-auto whitespace-pre py-2 font-mono text-sm">{line.text}</code>
            {result && <span className="sr-only">{result[i] ? "ถูกตำแหน่ง" : "ผิดตำแหน่ง"}</span>}
            <button
              id={`${id}-${line.key}-up`}
              type="button"
              onClick={() => move(i, i - 1)}
              disabled={i === 0}
              aria-label={`เลื่อนบรรทัด ${line.text.trim()} ขึ้น`}
              className={`${control} size-11 shrink-0 px-0 text-ink-secondary hover:bg-raised disabled:opacity-40 md:size-9`}
            >
              <ArrowUpIcon size={16} strokeWidth={1.5} aria-hidden />
            </button>
            <button
              id={`${id}-${line.key}-down`}
              type="button"
              onClick={() => move(i, i + 1)}
              disabled={i === lines.length - 1}
              aria-label={`เลื่อนบรรทัด ${line.text.trim()} ลง`}
              className={`${control} size-11 shrink-0 px-0 text-ink-secondary hover:bg-raised disabled:opacity-40 md:size-9`}
            >
              <ArrowDownIcon size={16} strokeWidth={1.5} aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      <p id={`${id}-help`} className="text-xs leading-5 text-ink-muted">
        ลากบรรทัดไปวางตรงที่คิดว่าถูก หรือกด Tab ไปที่ปุ่มลูกศรแล้วกด Enter เพื่อเลื่อนขึ้นลง
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={check} className={secondary}>
          ตรวจลำดับ
        </button>
        {result && (
          <p className="font-mono text-sm tabular-nums" aria-hidden="true">
            ถูก {result.filter(Boolean).length}/{result.length} บรรทัด
          </p>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}

export interface WarmupProps {
  warmup: Warmup;
  seed: string;
  done: { predict: boolean; parsons: boolean };
  onPredictDone: () => void;
  onParsonsDone: () => void;
}

/**
 * The warm-up before the editor (syllabus §4.1: PRIMM Predict, then the Parsons puzzle) as one
 * collapsible block with a two-tab switch, so only one exercise sits above the editor at a time.
 */
export function WarmupPanel({ warmup, seed, done, onPredictDone, onParsonsDone }: WarmupProps) {
  const tabs = [
    { id: "predict", label: "ทายผลลัพธ์", done: done.predict },
    ...(warmup.parsons ? [{ id: "parsons", label: "เรียงบรรทัดโค้ด", done: done.parsons }] : []),
  ];
  const finished = tabs.filter((t) => t.done).length;
  const complete = finished === tabs.length;
  const next = done.predict && warmup.parsons && !done.parsons ? "parsons" : "predict";
  const [open, setOpen] = useState(!complete);
  const [tab, setTab] = useState(next);
  const id = useId();
  // The ledger loads after the first render: follow it until the learner acts here, so a
  // finished warm-up starts collapsed but one just completed stays open on its explanation.
  const touched = useRef(false);
  useEffect(() => {
    if (touched.current) return;
    setOpen(!complete);
    setTab(next);
  }, [complete, next]);
  const choose = (target: string) => {
    touched.current = true;
    setTab(target);
  };

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const to = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const target = tabs[(to + tabs.length) % tabs.length];
    if (!target) return;
    choose(target.id);
    document.getElementById(`${id}-tab-${target.id}`)?.focus();
  }

  return (
    <section aria-labelledby={`${id}-title`} className="grid min-w-0 grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={`${id}-title`} className="text-base font-medium">
          อุ่นเครื่องก่อนลงมือ
        </h2>
        <span className="font-mono text-xs tabular-nums text-ink-muted">
          ทำแล้ว {finished}/{tabs.length}
        </span>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={() => {
            touched.current = true;
            setOpen(!open);
          }}
          className={`${control} ml-auto px-2 text-ink-secondary hover:bg-raised hover:text-ink-primary`}
        >
          {open ? "ย่อเก็บ" : complete ? "ทวนอีกรอบ" : "เปิดดู"}
          <ChevronDownIcon
            size={16}
            strokeWidth={1.5}
            aria-hidden
            className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          />
        </button>
      </div>
      <div id={`${id}-body`} hidden={!open} className="grid min-w-0 grid-cols-1 gap-4">
        {tabs.length > 1 && (
          <div
            role="tablist"
            aria-label="แบบฝึกอุ่นเครื่อง"
            className="grid grid-cols-2 gap-1 rounded-[12px] border border-hairline bg-surface p-1 sm:max-w-[360px]"
          >
            {tabs.map((t, i) => (
              <button
                key={t.id}
                id={`${id}-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`${id}-panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => choose(t.id)}
                onKeyDown={(event) => onTabKey(event, i)}
                className={`${control} text-ink-secondary hover:text-ink-primary aria-selected:bg-raised aria-selected:text-ink-primary`}
              >
                {t.label}
                {t.done && (
                  <>
                    <CheckIcon size={16} strokeWidth={1.5} aria-hidden className="text-pass" />
                    <span className="sr-only">(ทำแล้ว)</span>
                  </>
                )}
              </button>
            ))}
          </div>
        )}
        <div
          role="tabpanel"
          id={`${id}-panel-predict`}
          aria-labelledby={tabs.length > 1 ? `${id}-tab-predict` : `${id}-title`}
          hidden={tab !== "predict"}
        >
          <Predict
            predict={warmup.predict}
            onDone={() => {
              touched.current = true;
              onPredictDone();
            }}
          />
        </div>
        {warmup.parsons && (
          <div role="tabpanel" id={`${id}-panel-parsons`} aria-labelledby={`${id}-tab-parsons`} hidden={tab !== "parsons"}>
            <Parsons
              parsons={warmup.parsons}
              seed={seed}
              onSolved={() => {
                touched.current = true;
                onParsonsDone();
              }}
            />
          </div>
        )}
      </div>
    </section>
  );
}

/** The Studio's warm-up panel, handed down to wherever the lesson body places <WarmupSlot />. */
export const WarmupContext = createContext<ReactNode>(null);

/** Renders the warm-up under the authored #primm-predict heading, outside the prose styles. */
export function WarmupSlot() {
  return <div className="not-prose my-6">{useContext(WarmupContext)}</div>;
}
