"use client";

import type { RunResult } from "@cp/code-runner";
import { simulateBench } from "@cp/circuit-sim";
import type { LexiconEntry } from "@cp/curriculum-schema";
import { type MascotEvent, type MascotState, transition } from "@cp/mascot-jaokob";
import { JaoKobTutorDock, type TutorChatMessage } from "@cp/mascot-jaokob/react";
import { CheckIcon, ChevronDownIcon, MenuIcon, Volume2Icon } from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { CodexToast } from "@/components/CodexToast";
import { Dialog } from "@/components/Dialog";
import { MASTERY_TIERS, type MasteryTier as Tier } from "@/components/tiers";
import { TopBar } from "@/components/TopBar";
import type { CheckOutcome } from "@/lib/checks";
import { type LessonProgress, type LogbookEntry, learnerStore } from "@/lib/db";
import { achieved, depthOf, MILESTONES, type Milestone } from "@/lib/mastery";
import { readSse } from "@/lib/sse";
import { type DefenseGradeView, DefensePanel } from "./DefensePanel";
import { DepthContext } from "./depth";
import { MentalModelContext, MentalModelExplorer } from "./explorables";
import { EvidenceTag, LessonNav, type NavLesson, type TrackLink } from "./LessonNav";
import { LexiconContext, LexiconTerm } from "./LexiconTerm";
import { TryCodeContext, type TryRequest } from "./TryCode";
import type { ClientLesson } from "./types";
import { WarmupContext, WarmupPanel } from "./Warmup";
import { Workbench } from "./Workbench";

export interface StudioProps {
  lang: string;
  trackId: string;
  moduleId: string;
  trackTitleTh: string;
  lesson: ClientLesson;
  starterCode: string;
  lexicon: LexiconEntry[];
  unlockCards: { id: string; titleTh: string }[];
  trackLessons: NavLesson[];
  tracks: TrackLink[];
  cardsTotal: number;
  /** The lesson body places the warm-up under its #primm-predict heading; false keeps it after the body. */
  warmupInBody: boolean;
  /** The same for the explorable under the lesson's mental-model heading. */
  mentalModelInBody: boolean;
  /** The compiled lesson.mdx, rendered on the server. */
  children: ReactNode;
}

interface TutorMeta {
  mascot_state: MascotState;
  referenced_pins: number[];
  interaction_id: string | null;
  unlocked_hint_tier: 0 | 1 | 2 | 3;
}

/** What the learner's turn says when a hint button is pressed (labels match the dock's ladder). */
const HINT_ASK: Record<1 | 2 | 3, string> = {
  1: "ขอคำใบ้ขั้นที่ 1: แนวคิด",
  2: "ขอคำใบ้ขั้นที่ 2: ชี้จุด",
  3: "ขอคำใบ้ขั้นที่ 3: โครงย่อย",
};

/** Chat transcripts per lesson for this tab, so returning to a lesson brings its conversation back. */
const transcripts = new Map<string, TutorChatMessage[]>();
let turnSeq = 0;
const turnId = () => `turn-${++turnSeq}`;

/** Danger alerts the bench raises for a run (5 V, SPI flash, missing resistor...), by GPIO. */
function hazardPins({ pinCommands, hardwareEvents }: RunResult, tier: 1 | 2 | 3): number[] {
  const pins = simulateBench(pinCommands, { tier, hardwareEvents })
    .alerts.filter((alert) => alert.severity === "danger" && alert.gpio !== null)
    .map((alert) => alert.gpio as number);
  return [...new Set(pins)];
}

const CHALLENGES = Object.entries(MILESTONES) as [Milestone, (typeof MILESTONES)[Milestone]][];

/** The lesson's four milestones, folded so the first paragraph and the bench keep their place. */
function MicroChallenges({ done }: { done: ReadonlySet<Milestone> }) {
  return (
    <details data-slot="micro-challenges" className="group border-b border-hairline md:py-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-[8px] text-sm text-ink-secondary transition-colors duration-150 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent md:min-h-9 [&::-webkit-details-marker]:hidden">
        <span className="font-medium">ภารกิจย่อยของบทนี้</span>
        <span className="font-mono text-xs text-ink-muted tabular-nums">
          {done.size}/{CHALLENGES.length}
        </span>
        <ChevronDownIcon
          size={16}
          strokeWidth={1.5}
          aria-hidden
          className="mr-2 ml-auto transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <ul className="grid gap-3 pt-2 pb-3">
        {CHALLENGES.map(([kind, { titleTh, hintTh, evidenceTier }]) => (
          <li
            key={kind}
            data-done={done.has(kind) || undefined}
            className="flex items-start gap-2 text-sm leading-6"
          >
            <span aria-hidden="true" className="inline-flex h-6 w-4 shrink-0 items-center justify-center">
              {done.has(kind) ? (
                <CheckIcon size={16} strokeWidth={1.5} className="text-pass" />
              ) : (
                <span className="size-2 rounded-full border border-ink-muted" />
              )}
            </span>
            <span className="grid min-w-0 flex-1">
              <span>
                {titleTh}
                <span className="sr-only">{done.has(kind) ? " (ทำแล้ว)" : " (ยังไม่ได้ทำ)"}</span>
              </span>
              <span className="text-xs leading-5 text-ink-muted">{hintTh}</span>
            </span>
            {evidenceTier && (
              <span className="inline-flex h-6 shrink-0 items-center">
                <EvidenceTag tier={evidenceTier} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** One line on what the chosen depth changes, in sight while the pass criteria stay folded. */
const DEPTH_CUE: Record<Tier, string> = {
  1: "อ่านแกนหลักก่อน ส่วนเจาะลึกพับเก็บไว้ให้แล้ว",
  2: "เปิดส่วนเจาะลึกให้ครบแล้ว ลองคิดถึงกรณีขอบไปด้วย",
  3: "เปิดให้ครบทุกส่วนแล้ว จะเริ่มจากไฟล์ว่างก็ได้",
};

const NONE: readonly string[] = [];

type Focus = "normal" | "bench" | "read";
const FOCUS_MODES: { id: Focus; label: string }[] = [
  { id: "normal", label: "ปกติ" },
  { id: "bench", label: "ขยายโต๊ะทดลอง" },
  { id: "read", label: "โหมดอ่านเต็มจอ" },
];

/** Gives the whole width to the bench or to the lesson. The other side only hides, so its run and draft live on. */
function FocusSwitch({
  value,
  onChange,
  className,
}: {
  value: Focus;
  onChange: (next: Focus) => void;
  className: string;
}) {
  return (
    <fieldset data-slot="focus-mode" className={className}>
      <legend className="sr-only">มุมมองหน้าเรียน</legend>
      {FOCUS_MODES.map((mode) => (
        <button
          key={mode.id}
          type="button"
          aria-pressed={value === mode.id}
          onClick={() => onChange(mode.id)}
          className="inline-flex min-h-11 items-center justify-center rounded-[6px] px-2 text-sm font-medium whitespace-nowrap text-ink-secondary transition-colors duration-150 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent aria-pressed:bg-raised aria-pressed:text-ink-primary lg:min-h-8"
        >
          {mode.label}
        </button>
      ))}
    </fieldset>
  );
}

/**
 * The lesson layer being read, 1 to 5: the last landmark whose top has passed the upper quarter of the
 * reading pane. The margin reaches far above it, so a jump past several landmarks still reports each one.
 */
function useReadingLayer(historyId: string, mentalModelId: string) {
  const article = useRef<HTMLElement>(null);
  const [layer, setLayer] = useState<number | null>(null);
  useEffect(() => {
    const split = window.matchMedia("(min-width: 48rem)");
    const panes = window.matchMedia("(min-width: 80rem)");
    let observer: IntersectionObserver | undefined;
    function watch() {
      observer?.disconnect();
      // In page order. The hands-on layer opens at the warm-up, and on a phone the bench follows the lesson.
      const landmarks = (
        [
          ["lexicon", 2],
          [historyId, 1],
          [mentalModelId, 3],
          ["primm-predict", 4],
          ["professor-defense", 5],
          ...(split.matches ? [] : [["workbench", 4] as const]),
        ] as const
      ).flatMap(([id, n]) => {
        const node = document.getElementById(id);
        return node ? [{ node, n }] : [];
      });
      const passed = new Set<Element>();
      observer = new IntersectionObserver(
        (entries) => {
          for (const { target, isIntersecting } of entries)
            if (isIntersecting) passed.add(target);
            else passed.delete(target);
          setLayer(landmarks.findLast(({ node }) => passed.has(node))?.n ?? null);
        },
        // From xl the lesson scrolls inside its own pane.
        { root: panes.matches ? article.current : null, rootMargin: "1000000px 0px -75% 0px" },
      );
      for (const { node } of landmarks) observer.observe(node);
    }
    watch();
    split.addEventListener("change", watch);
    panes.addEventListener("change", watch);
    return () => {
      observer?.disconnect();
      split.removeEventListener("change", watch);
      panes.removeEventListener("change", watch);
    };
  }, [historyId, mentalModelId]);
  return { article, layer };
}

export function Studio(props: StudioProps) {
  const { lang, trackId, moduleId, lesson } = props;
  const lessonKey = `${lang}/${trackId}/${moduleId}`;
  const circuit = lesson.workbenchMode === "code-and-circuit";
  const lexiconById = useMemo(() => new Map(props.lexicon.map((e) => [e.id, e])), [props.lexicon]);

  const [tier, setTier] = useState<Tier>(1);
  const [progress, setProgress] = useState<LessonProgress[]>([]);
  const [cardsUnlocked, setCardsUnlocked] = useState(0);
  const [log, setLog] = useState<LogbookEntry[]>([]);
  const [storage, setStorage] = useState<"indexeddb" | "memory">("indexeddb");
  const [mascot, setMascot] = useState<MascotState>("idle");
  const [reply, setReply] = useState("");
  const [messages, setMessages] = useState<TutorChatMessage[]>(() => transcripts.get(lessonKey) ?? []);
  const [alertPins, setAlertPins] = useState<number[]>([]);
  const [hintTier, setHintTier] = useState<0 | 1 | 2 | 3>(0);
  const [defenseOpen, setDefenseOpen] = useState(false);
  const [focusPin, setFocusPin] = useState<{ gpio: number; nonce: number } | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [split, setSplit] = useState(48);
  const [focus, setFocus] = useState<Focus>("normal");
  const [tryRequest, setTryRequest] = useState<TryRequest | null>(null);
  const [unlocked, setUnlocked] = useState<readonly string[]>(NONE);
  /** The bench tier of the last run, null after one without a board: a Sandbox can differ from its lesson. */
  const [board, setBoard] = useState<1 | 2 | 3 | null>(null);
  /** The lesson whose depth the learner has already picked on this page. */
  const pickedDepth = useRef("");
  const code = useRef(props.starterCode);
  const lastRun = useRef<RunResult | null>(null);
  const errorStreak = useRef(0);
  const interaction = useRef<string | undefined>(undefined);
  const draftTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The defense explanation the 400 ms debounce has not written yet. */
  const pendingDefense = useRef<string | null>(null);
  /** The lesson whose trace this page already logged as inspected, so stepping writes once. */
  const inspected = useRef("");

  const dispatch = (event: MascotEvent) => setMascot((state) => transition(state, event));

  useEffect(() => {
    transcripts.set(lessonKey, messages);
  }, [lessonKey, messages]);

  const append = (...turns: TutorChatMessage[]) => setMessages((list) => [...list, ...turns]);
  const patch = (id: string, change: Partial<TutorChatMessage>) =>
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...change } : m)));
  const drop = (...ids: string[]) => setMessages((list) => list.filter((m) => !ids.includes(m.id)));

  /** A finished JaoKob line: shown in the thread and read out once by the dock's live region. */
  function say(text: string, state?: MascotState) {
    append({ id: turnId(), role: "jaokob", text, state });
    setReply(text);
  }
  const current = progress.find((row) => row.key === lessonKey);

  const refresh = useCallback(async () => {
    const store = learnerStore();
    const [rows, cards, entries] = await Promise.all([store.lessons(), store.cards(), store.logbook()]);
    setProgress(rows);
    setCardsUnlocked(cards.length);
    setLog(entries);
    setStorage(store.status());
    return rows;
  }, []);

  // Depth: ?tier= from the home page, else this lesson's own, else the latest picked anywhere, else 1.
  // Only a pick is written down, so a lesson never opened before keeps following the latest one.
  useEffect(() => {
    const lastVisitedAt = Date.now();
    void refresh().then((rows) => {
      const fromQuery = Number(new URLSearchParams(window.location.search).get("tier"));
      const asked = ([1, 2, 3] as const).find((t) => t === fromQuery);
      if (pickedDepth.current === lessonKey) return void learnerStore().updateLesson(lessonKey, { lastVisitedAt });
      setTier(asked ?? depthOf(rows, lessonKey));
      void learnerStore().updateLesson(lessonKey, {
        lastVisitedAt,
        ...(asked && { targetTier: asked, targetTierAt: lastVisitedAt }),
      });
    });
  }, [lessonKey, refresh]);

  /** Writes a pending defense draft under this render's lesson, now: on the timer, a lesson switch or pagehide. */
  function flushDefense() {
    clearTimeout(draftTimer.current);
    const text = pendingDefense.current;
    if (text === null) return;
    pendingDefense.current = null;
    void learnerStore().updateLesson(lessonKey, { defenseDraft: text });
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: flushDefense reads refs; it must bind the lesson being left
  useEffect(() => {
    window.addEventListener("pagehide", flushDefense);
    return () => {
      window.removeEventListener("pagehide", flushDefense);
      flushDefense();
    };
  }, [lessonKey]);

  const update = async (patch: Omit<LessonProgress, "key">) => {
    await learnerStore().updateLesson(lessonKey, patch);
    return refresh();
  };

  /** Marks a milestone in the ledger and the Lab Logbook together; the logbook keeps only the first time. */
  async function achieve(kind: Milestone, patch: Omit<LessonProgress, "key"> = {}) {
    const { titleTh, evidenceTier } = MILESTONES[kind];
    const detailTh = `Stage ${lesson.stageNumber} · ${props.trackTitleTh}`;
    await Promise.all([
      learnerStore().updateLesson(lessonKey, { ...patch, milestones: [kind] }),
      learnerStore().recordLog({ kind, lessonKey, titleTh, detailTh, evidenceTier }),
    ]);
    await refresh();
  }

  const hasParsons = Boolean(lesson.primmWarmup.parsons);
  async function onWarmup(patch: Omit<LessonProgress, "key">) {
    const rows = await update(patch);
    const row = rows.find(({ key }) => key === lessonKey);
    if (achieved(row, hasParsons).has("warmup-done")) await achieve("warmup-done");
  }

  function onInspect() {
    if (inspected.current === lessonKey) return;
    inspected.current = lessonKey;
    if (!current?.milestones?.includes("memory-inspected")) void achieve("memory-inspected");
  }

  function chooseTier(next: Tier) {
    pickedDepth.current = lessonKey;
    setTier(next);
    // A reload must not bring back the depth the home page's link asked for.
    const url = new URL(window.location.href);
    if (url.searchParams.has("tier")) {
      url.searchParams.set("tier", String(next));
      window.history.replaceState(window.history.state, "", url);
    }
    void update({ targetTier: next, targetTierAt: Date.now() });
  }

  function onResult(result: RunResult, benchTier: 1 | 2 | 3 | null) {
    lastRun.current = result;
    errorStreak.current = result.diagnostics.some((d) => d.severity === "error")
      ? errorStreak.current + 1
      : 0;
    setBoard(benchTier);
    const pins = benchTier === null ? [] : hazardPins(result, benchTier);
    if (pins.length) {
      setAlertPins(pins);
      dispatch({ type: "HAZARD" });
    } else if (mascot === "circuit-alert") {
      setAlertPins([]);
      dispatch({ type: "HAZARD_CLEARED" });
    }
  }

  async function onChecked(outcomes: CheckOutcome[]) {
    if (!outcomes.length || !outcomes.every((o) => o.passed)) return;
    const unlocked = await learnerStore().unlockCards(lesson.layers.guidedLab.unlockCardIds);
    await achieve("checks-passed", { checksPassedAt: Date.now() });
    const names = props.unlockCards.filter((c) => unlocked.includes(c.id)).map((c) => c.titleTh);
    dispatch({ type: "TUTOR_REPLY", state: "celebrating" });
    say(
      `ผ่านชุดตรวจครบทั้ง ${outcomes.length} กรณีบนเครื่องจำลองแล้ว${names.length ? ` การ์ด ${names.join(" และ ")} เข้าคลังของเธอด้วย` : ""} ทีนี้ลองอธิบายให้กบฟังว่าทำไมโค้ดนี้ถึงทำงาน ถ้าอธิบายได้ครบก็จะได้ตรา Professor Defense`,
      "celebrating",
    );
  }

  /**
   * One tutor turn over SSE: `shown` (the learner's line) and an empty JaoKob turn go into the
   * thread at once, then meta, delta and done stream into that turn. Throws, after removing the
   * unanswered JaoKob turn, so the caller can keep the draft or explain the failure.
   */
  async function ask(message: string, requestedTier: number, shown: TutorChatMessage, hint?: number) {
    const answer = turnId();
    append(shown, { id: answer, role: "jaokob", text: "", tier: hint });
    dispatch({ type: "REQUEST_SENT" });
    try {
      await stream(message, requestedTier, answer);
    } catch (error) {
      drop(answer);
      dispatch({ type: "SETTLE" });
      throw error;
    }
  }

  async function stream(message: string, requestedTier: number, answer: string) {
    const run = lastRun.current;
    const response = await fetch("/api/ai/tutor", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        lang,
        track: trackId,
        lesson: moduleId,
        message,
        hintTier: requestedTier,
        activeCode: code.current,
        depthTier: tier,
        diagnostics: (run?.diagnostics ?? [])
          .slice(0, 50)
          .map((d) => `${d.line}:${d.column}: ${d.severity}: ${d.message}`.slice(0, 500)),
        compileErrorStreak: errorStreak.current,
        pinStates: (run?.pinTelemetry ?? []).map((p) => ({
          gpio: p.pin,
          mode: p.mode,
          level: p.level,
          voltage: p.level === "HIGH" && p.mode === "OUTPUT" ? 3.3 : 0,
        })),
        previousInteractionId: interaction.current,
      }),
    });
    if (!response.ok || !response.body) throw new Error(`tutor ${response.status}`);
    let text = "";
    for await (const { event, data } of readSse(response.body)) {
      if (event === "meta") {
        const meta = data as TutorMeta;
        setHintTier(meta.unlocked_hint_tier);
        interaction.current = meta.interaction_id ?? undefined;
        setAlertPins(meta.referenced_pins);
        dispatch(
          meta.mascot_state === "circuit-alert"
            ? { type: "HAZARD" }
            : { type: "TUTOR_REPLY", state: meta.mascot_state },
        );
        patch(answer, { state: meta.mascot_state });
      } else if (event === "delta") {
        text += (data as { text: string }).text;
        patch(answer, { text });
      } else if (event === "done") {
        text += `\n\n${(data as { follow_up_question_th: string }).follow_up_question_th}`;
        patch(answer, { text });
      }
    }
    if (!text) throw new Error("tutor: empty reply");
    // Announced once, whole, after the stream: a live region re-reading every delta is noise.
    setReply(text);
  }

  async function gradeDefense(explanation: string): Promise<DefenseGradeView | { unavailable: string }> {
    const response = await fetch("/api/ai/defense", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lang, track: trackId, lesson: moduleId, explanation }),
    });
    const body = (await response.json()) as
      | { available: true; grade: DefenseGradeView }
      | { available: false; reason: string };
    if (response.status === 503 && !body.available) {
      say("ตอนนี้กบยังให้คะแนนไม่ได้ คำอธิบายของเธอยังอยู่ครบในแผงสอบ ไว้ค่อยส่งใหม่อีกทีนะ");
      return { unavailable: body.reason };
    }
    if (!response.ok || !body.available) throw new Error(`defense ${response.status}`);
    const { grade } = body;
    if (grade.passed) {
      await achieve("defense-sealed", { defenseSealedAt: Date.now() });
      dispatch({ type: "TUTOR_REPLY", state: "celebrating" });
      say(`ได้ ${grade.total}/10 ผ่าน Professor Defense แล้ว รับตราประทับของด่านนี้ไปได้เลย`, "celebrating");
    } else {
      say(
        grade.needsProbe
          ? lesson.layers.professorDefense.probeQuestions.edgeCaseProbeTh
          : `ได้ ${grade.total}/10 ยังไม่ถึงเกณฑ์ ลองเล่ากลไกให้ละเอียดขึ้นและพูดถึงกรณีขอบด้วย แล้วส่งมาใหม่ได้เลย`,
        "professor-mode",
      );
    }
    return grade;
  }

  /** Something on the bench needs the learner: bring it back if the lesson has the whole width. */
  const showBench = () => setFocus((mode) => (mode === "read" ? "normal" : mode));

  const openTry = useCallback((request: TryRequest) => {
    setFocus((mode) => (mode === "read" ? "normal" : mode));
    setTryRequest({ ...request });
  }, []);

  function startDefense() {
    showBench();
    dispatch({ type: "START_DEFENSE" });
    setDefenseOpen(true);
    say(lesson.layers.professorDefense.challengePromptTh, "professor-mode");
  }

  function endDefense() {
    dispatch({ type: "END_DEFENSE" });
    setDefenseOpen(false);
  }

  function onSplitKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.key === "ArrowLeft" ? -4 : event.key === "ArrowRight" ? 4 : 0;
    if (!step && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    setSplit((value) =>
      event.key === "Home" ? 30 : event.key === "End" ? 70 : Math.min(70, Math.max(30, value + step)),
    );
  }

  function onSplitDrag(event: PointerEvent<HTMLDivElement>) {
    const row = event.currentTarget.parentElement;
    if (!row) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const move = (e: globalThis.PointerEvent) => {
      const rect = row.getBoundingClientRect();
      setSplit(Math.min(70, Math.max(30, ((e.clientX - rect.left) / rect.width) * 100)));
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  const nav = {
    lang,
    trackId,
    moduleId,
    tracks: props.tracks,
    lessons: props.trackLessons,
    progress: new Map(
      props.trackLessons.flatMap(({ moduleId: id }) => {
        const row = progress.find(({ key }) => key === `${lang}/${trackId}/${id}`);
        return row ? [[id, row] as const] : [];
      }),
    ),
    log,
    ledger: {
      cardsUnlocked,
      cardsTotal: props.cardsTotal,
      seals: progress.filter((row) => row.defenseSealedAt).length,
    },
  };
  const tierInfo = lesson.masteryTiers[`tier${tier}`];
  const layers = lesson.layers;
  const { article, layer } = useReadingLayer(layers.history.mdxSectionId, layers.mentalModel.mdxSectionId);
  // Short enough that all five stay on one line at 390 px.
  const layerLinks = [
    { n: 1, href: `#${layers.history.mdxSectionId}`, label: "ที่มา" },
    { n: 2, href: "#lexicon", label: "ศัพท์" },
    { n: 3, href: `#${layers.mentalModel.mdxSectionId}`, label: "ภาพจำ" },
    { n: 4, href: "#workbench", label: "ลงมือ" },
    { n: 5, href: "#professor-defense", label: "อธิบายกลับ" },
  ];
  // Predict and Parsons follow the lesson's own history and mental model (syllabus §4.1).
  const warmup = (
    <WarmupPanel
      warmup={lesson.primmWarmup}
      seed={lesson.id}
      done={{ predict: current?.predictDone === true, parsons: current?.parsonsDone === true }}
      onPredictDone={() => void onWarmup({ predictDone: true })}
      onParsonsDone={() => void onWarmup({ parsonsDone: true })}
    />
  );
  const explorer = <MentalModelExplorer kind={layers.mentalModel.visualizerKind} />;
  // Lesson titles are authored as "Stage N: …"; the meta line already names the stage.
  const bare = (title: string) => title.replace(/^Stage \d+:\s*/, "");

  return (
    <div className="min-h-dvh xl:grid xl:h-dvh xl:grid-cols-[minmax(0,1fr)_auto] xl:grid-rows-[56px_minmax(0,1fr)] xl:overflow-clip [&>.jk-dock]:xl:col-start-2 [&>.jk-dock]:xl:row-span-2 [&>.jk-dock]:xl:row-start-1">
      <div className="xl:col-start-1 xl:row-start-1">
        <TopBar
          start={
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              aria-haspopup="dialog"
              aria-label={`เปิดสารบัญบทเรียน (S${lesson.stageNumber})`}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-[8px] text-sm font-medium text-ink-secondary transition-colors duration-150 hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent sm:px-2"
            >
              <MenuIcon size={18} strokeWidth={1.5} aria-hidden />
              <span className="max-sm:hidden">สารบัญ ·</span>
              <span className="font-mono text-xs text-ink-muted">S{lesson.stageNumber}</span>
            </button>
          }
          tools={
            <FocusSwitch
              value={focus}
              onChange={setFocus}
              className="flex shrink-0 rounded-[8px] border border-hairline p-0.5 max-lg:hidden"
            />
          }
        />
        {/* No room beside the wordmark under 1024 px: three equal targets on a row of their own. */}
        <FocusSwitch
          value={focus}
          onChange={setFocus}
          className="grid grid-cols-3 border-b border-hairline bg-surface px-4 py-0.5 md:px-6 lg:hidden"
        />
      </div>

      <Dialog open={navOpen} onClose={() => setNavOpen(false)} variant="navigation" title="สารบัญบทเรียน">
        <LessonNav {...nav} />
      </Dialog>

      <DepthContext value={tier}>
        <TryCodeContext value={openTry}>
          <main
            data-focus={focus}
            className={`min-w-0 xl:col-start-1 xl:row-start-2 xl:flex xl:overflow-clip ${focus === "normal" ? "md:grid md:grid-cols-[minmax(0,48fr)_minmax(0,52fr)]" : ""}`}
            style={{ "--split": focus === "read" ? "100%" : `${split}%` } as CSSProperties}
          >
            <article
              ref={article}
              hidden={focus === "bench"}
              className="@container relative min-w-0 px-4 md:px-6 xl:w-(--split) xl:shrink-0 xl:overflow-y-auto"
            >
              {/* The reading measure; the padding sits here so the layer bar can stick to the very top. Read alone,
                  the lesson ends the page, so its last lines need the tutor pill's room below them. */}
              <div className={`mx-auto max-w-[65ch] pt-4 md:pt-6 ${focus === "read" ? "pb-24" : "pb-6"}`}>
                <header className="grid gap-1">
                  <p className="truncate font-mono text-xs leading-5 text-ink-muted">
                    Stage {lesson.stageNumber} · {props.trackTitleTh}
                  </p>
                  <h1 className="text-2xl leading-[1.3] font-semibold md:text-[28px]">{bare(lesson.titleTh)}</h1>
                  <p className="text-sm text-ink-secondary">{bare(lesson.titleEn)}</p>
                </header>

                <nav
                  aria-label="ชั้นของบทเรียน"
                  className="sticky top-0 z-20 mt-2 flex justify-between border-b border-hairline bg-canvas"
                >
                  {layerLinks.map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      aria-current={layer === link.n ? "location" : undefined}
                      // Before the browser follows the link, so its target is on the page again.
                      onClick={link.n === 4 ? showBench : undefined}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-[8px] px-1 text-sm whitespace-nowrap text-ink-secondary transition-colors duration-150 hover:bg-raised hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent relative after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 aria-[current]:text-ink-primary aria-[current]:after:bg-accent md:min-h-9 @md:px-2"
                    >
                      <span className="font-mono text-xs text-ink-muted tabular-nums">{link.n}</span>
                      {link.label}
                    </a>
                  ))}
                </nav>

                {/* Goal switch and disclosure share one grid cell, so opening it moves neither of them. */}
                <section aria-labelledby="tier-title" className="grid border-b border-hairline py-1">
                  <div className="z-10 col-start-1 row-start-1 flex items-center gap-3 self-start justify-self-start">
                    <h2 id="tier-title" className="sr-only text-sm font-medium @md:not-sr-only">
                      เป้าหมายของคุณในบทนี้
                    </h2>
                    <fieldset className="flex">
                      <legend className="sr-only">ระดับเป้าหมาย</legend>
                      {MASTERY_TIERS.map((t) => (
                        <label
                          key={t.tier}
                          className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-[8px] px-2 text-sm font-medium text-ink-secondary transition-colors duration-150 hover:text-ink-primary has-[:checked]:bg-raised has-[:checked]:text-ink-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent md:min-h-9 @md:px-3"
                        >
                          <input
                            type="radio"
                            name={`tier-${lessonKey}`}
                            value={t.tier}
                            checked={tier === t.tier}
                            onChange={() => chooseTier(t.tier)}
                            className="sr-only"
                          />
                          {t.label}
                        </label>
                      ))}
                    </fieldset>
                  </div>
                  <details className="group col-start-1 row-start-1 min-w-0">
                    <summary className="ml-auto flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 rounded-[8px] px-2 text-sm text-ink-secondary transition-colors duration-150 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent md:min-h-9 [&::-webkit-details-marker]:hidden">
                      เกณฑ์ผ่าน
                      <ChevronDownIcon
                        size={16}
                        strokeWidth={1.5}
                        aria-hidden
                        className="transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
                      />
                    </summary>
                    <dl className="grid gap-3 pt-2 pb-3 text-sm leading-6">
                      <div className="grid gap-1">
                        <dt className="text-xs text-ink-muted">สิ่งที่จะทำได้</dt>
                        <dd>{tierInfo.objectiveTh}</dd>
                      </div>
                      <div className="grid gap-1">
                        <dt className="text-xs text-ink-muted">ผ่านเมื่อ</dt>
                        <dd className="text-ink-secondary">{tierInfo.passCriteriaTh}</dd>
                      </div>
                    </dl>
                  </details>
                  <p
                    data-slot="depth-cue"
                    aria-live="polite"
                    className="col-start-1 py-1 text-xs leading-5 text-ink-secondary"
                  >
                    {DEPTH_CUE[tier]}
                    {tier === 3 && (
                      <a
                        href="#cross-language"
                        className="ml-1 rounded-[4px] text-link underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        เทียบกับภาษาอื่น
                      </a>
                    )}
                  </p>
                </section>

                <MicroChallenges done={achieved(current, hasParsons)} />

                {/* One scrolling row on a phone keeps the first paragraph in the upper half of the screen; the edge fade says there is more. */}
                <section
                  id="lexicon"
                  aria-labelledby="lexicon-title"
                  className="mt-2 flex scroll-mt-14 items-baseline gap-x-3 md:mt-3"
                >
                  <h2 id="lexicon-title" className="inline-flex shrink-0 items-center gap-1 text-sm font-medium max-md:sr-only">
                    ศัพท์
                    <span className="sr-only">และเสียงอ่านของบทนี้</span>
                    <Volume2Icon size={16} strokeWidth={1.5} aria-hidden className="text-ink-muted" />
                  </h2>
                  <ul className="flex min-w-0 gap-1 max-md:-mx-4 max-md:scroll-px-12 max-md:overflow-x-auto max-md:mask-r-from-[calc(100%-3rem)] max-md:pr-12 max-md:pl-3 md:flex-wrap">
                    {props.lexicon.map((entry) => (
                      <li key={entry.id} className="shrink-0 whitespace-nowrap">
                        <LexiconTerm entry={entry} />
                      </li>
                    ))}
                  </ul>
                </section>

                <MentalModelContext value={explorer}>
                  <WarmupContext value={warmup}>
                    <LexiconContext value={lexiconById}>
                      <div className="prose mt-8 max-w-none min-w-0">{props.children}</div>
                    </LexiconContext>
                  </WarmupContext>
                </MentalModelContext>
                {!props.mentalModelInBody && <div className="mt-8">{explorer}</div>}
                {!props.warmupInBody && <div className="mt-8 border-t border-hairline pt-6">{warmup}</div>}

                {tier === 3 && (
                  <section id="cross-language" aria-labelledby="cross-language-title" className="mt-12 scroll-mt-14 border-t border-hairline pt-6">
                    <h2 id="cross-language-title" className="text-lg font-medium">
                      แนวคิดเดียวกันในภาษาอื่น
                    </h2>
                    <ul className="mt-3 grid gap-3 text-sm leading-6" aria-label="สะพานข้ามภาษา">
                      {lesson.crossLanguageLinks.map((link) => (
                        <li key={`${link.languageId}-${link.idiom}`}>
                          <span className="font-mono text-xs text-ink-muted">{link.languageId}</span>{" "}
                          <code className="font-mono">{link.idiom}</code>
                          <span className="block text-ink-secondary">{link.contrastTh}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <section
                  id="professor-defense-cta"
                  aria-labelledby="defense-cta"
                  data-emphasis={tier === 3 || undefined}
                  className="mt-12 grid gap-3 border-t border-hairline pt-6 data-emphasis:border-t-2 data-emphasis:border-accent"
                >
                  <p className="font-mono text-xs text-ink-muted">ชั้นที่ 5 · Professor Defense</p>
                  <h2 id="defense-cta" className="text-lg font-medium">
                    อธิบายให้เจ้ากบฟังด้วยคำของคุณเอง
                  </h2>
                  <p className="text-sm leading-6 text-ink-secondary">{layers.professorDefense.challengePromptTh}</p>
                  {tier === 3 && (
                    <p className="text-sm leading-6">
                      โหมดมืออาชีพจบที่การสอบนี้ ต้องได้อย่างน้อย {layers.professorDefense.rubricWeights.passingScore}/10 จึงจะผ่าน
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={startDefense}
                    disabled={defenseOpen}
                    className={`inline-flex min-h-11 items-center justify-self-start rounded-[8px] border px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60 md:min-h-10 ${tier === 3 ? "border-transparent bg-ink-primary text-canvas hover:bg-ink-secondary" : "border-hairline-strong bg-raised hover:border-accent"}`}
                  >
                    {current?.defenseSealedAt ? "สอบอีกครั้ง" : "เริ่มสอบอธิบายกลับ"}
                  </button>
                </section>
              </div>
            </article>

            {/* biome-ignore lint/a11y/useSemanticElements: the APG window splitter is a focusable role="separator"; <hr> cannot take focus */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="ปรับสัดส่วนบทเรียนกับโต๊ะทดลอง"
              hidden={focus !== "normal"}
              aria-valuemin={30}
              aria-valuemax={70}
              aria-valuenow={Math.round(split)}
              tabIndex={0}
              onKeyDown={onSplitKey}
              onPointerDown={onSplitDrag}
              className="hidden w-2 shrink-0 cursor-col-resize border-x border-hairline bg-deepest transition-colors duration-150 hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent xl:block"
            />

            <div
              hidden={focus === "read"}
              className="min-w-0 border-t border-hairline bg-surface px-4 pt-6 pb-24 md:sticky md:top-0 md:h-dvh md:overflow-y-auto md:border-t-0 md:border-l md:px-6 xl:pt-4 xl:relative xl:h-auto xl:flex-1 xl:border-l-0"
            >
              <div className="@container grid grid-cols-1 gap-8">
                {storage === "memory" && (
                  <p role="status" className="rounded-[8px] bg-raised px-3 py-2 text-sm leading-6 text-warn">
                    เบราว์เซอร์นี้ไม่ให้บันทึกลงเครื่อง (IndexedDB ถูกปิด) งานในหน้านี้จะหายเมื่อปิดแท็บ
                  </p>
                )}
                {defenseOpen && (
                  <DefensePanel
                    defense={layers.professorDefense}
                    initialDraft={current?.defenseDraft ?? ""}
                    onDraft={(text) => {
                      pendingDefense.current = text;
                      clearTimeout(draftTimer.current);
                      draftTimer.current = setTimeout(flushDefense, 400);
                    }}
                    onSubmit={gradeDefense}
                    onClose={endDefense}
                  />
                )}
                <Workbench
                  lessonKey={lessonKey}
                  lesson={lesson}
                  starterCode={props.starterCode}
                  onCodeChange={(value) => {
                    code.current = value;
                  }}
                  onShow={(result) => {
                    lastRun.current = result;
                    errorStreak.current = 0;
                  }}
                  onResult={onResult}
                  onChecked={(outcomes) => void onChecked(outcomes)}
                  onUnlock={setUnlocked}
                  onInspect={onInspect}
                  focusPin={focusPin}
                  tryRequest={tryRequest}
                />
              </div>
            </div>
          </main>
        </TryCodeContext>
      </DepthContext>

      <CodexToast ids={unlocked} onClose={() => setUnlocked(NONE)} />

      <JaoKobTutorDock
        defaultOpen={false}
        lessonId={lesson.id}
        trackId={`${lang}/${trackId}`}
        mascotState={mascot}
        hintTier={hintTier}
        facing="left"
        audioEnabled={false}
        reducedMotion={false}
        reply={reply}
        messages={messages}
        alertPins={alertPins}
        onFocusPin={
          circuit || board !== null
            ? (gpio) => {
                showBench();
                setFocusPin({ gpio, nonce: Date.now() });
              }
            : undefined
        }
        onRequestHint={(requested) => {
          const shown = { id: turnId(), role: "learner", text: HINT_ASK[requested] } as const;
          ask(`ขอคำใบ้ Tier ${requested}`, requested, shown, requested).catch(() => {
            say("คำใบ้รอบนี้ยังมาไม่ถึง ลองกดขอใหม่อีกครั้งนะ");
          });
        }}
        onStartProfessorDefense={startDefense}
        onSendMessage={async (message) => {
          const shown = { id: turnId(), role: "learner", text: message } as const;
          try {
            if (mascot === "professor-mode") {
              append(shown);
              await gradeDefense(message);
            } else await ask(message, hintTier, shown);
          } catch (error) {
            // The dock keeps the draft for a retry, so the thread must not keep a copy as sent.
            drop(shown.id);
            throw error;
          }
        }}
      />
    </div>
  );
}
