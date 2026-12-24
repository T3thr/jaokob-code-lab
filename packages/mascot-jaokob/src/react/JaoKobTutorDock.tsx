"use client";

import tokens from "@cp/design-tokens/tokens.json" with { type: "json" };
import {
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { Facing, MascotState } from "../state-machine.ts";
import { CLICK_URL } from "./assets.ts";
import { JaoKobLotusMark, JaoKobPortrait } from "./JaoKobPortrait.tsx";

/** One turn of the study conversation. `tier` marks a hint turn, `state` the mood JaoKob replied in. */
export interface TutorChatMessage {
  id: string;
  role: "learner" | "jaokob";
  text: string;
  tier?: number;
  state?: MascotState;
}

/**
 * jaokob-mascot-and-ai.md §2.3 contract, plus `reply` for the live region and the circuit-alert
 * pins (DESIGN_SYSTEM.md §3.4: the warning must name the GPIO to fix).
 */
export interface JaoKobTutorDockProps {
  lessonId: string;
  /** e.g. "c-cpp/iot-esp32" */
  trackId: string;
  mascotState: MascotState;
  /** 0 = no hint yet, 1–3 = Socratic tier reached. */
  hintTier: 0 | 1 | 2 | 3;
  facing: Facing;
  audioEnabled: boolean;
  reducedMotion: boolean;
  onRequestHint: (tier: 1 | 2 | 3) => void;
  onStartProfessorDefense: () => void;
  onSendMessage: (message: string) => Promise<void>;
  /**
   * Latest JaoKob reply, announced through aria-live="polite". Without `messages` it is also the
   * visible answer; with them, pass it once a streamed turn is complete so it is read out once.
   */
  reply?: string;
  /** The whole conversation, oldest first: renders a scrollable two-way thread. */
  messages?: ReadonlyArray<TutorChatMessage>;
  /** GPIO pins behind a circuit-alert, from TutorResponse.referenced_pins. */
  alertPins?: number[];
  /** Jump the workbench to a pin; without it the pins show as plain tags. */
  onFocusPin?: (gpio: number) => void;
  /** Start open; this first open moves no focus. */
  defaultOpen?: boolean;
}

const STATE_LABEL: Record<MascotState, string> = {
  idle: "พร้อมช่วย",
  listening: "กำลังฟัง",
  thinking: "กำลังอ่านโค้ดและผลรัน",
  explaining: "กำลังอธิบาย",
  "playful-scold": "ชวนกลับเข้าโจทย์",
  celebrating: "ผ่านด่านแล้ว",
  "circuit-alert": "เตือนวงจร: ตรวจขา GPIO ก่อนจ่ายไฟ",
  "professor-mode": "โหมดทดสอบศาสตราจารย์",
};
const CUE_STATES = new Set<MascotState>([
  "explaining",
  "playful-scold",
  "celebrating",
  "circuit-alert",
]);
const TIERS = [
  { tier: 1, label: "Tier 1: แนวคิด" },
  { tier: 2, label: "Tier 2: ชี้จุด" },
  { tier: 3, label: "Tier 3: โครงย่อย" },
] as const;
const RUBRIC = ["ความถูกต้องของแนวคิด (0–4)", "การรู้ทันกรณีขอบ (0–4)", "ความชัดเจนของศัพท์ (0–2)"];
/** JaoKob's opening line while the thread is still empty: his voice (กบ / เธอ), not chrome copy. */
const WELCOME: TutorChatMessage = {
  id: "jk-welcome",
  role: "jaokob",
  text: "กบนั่งอยู่ข้าง ๆ ตรงนี้นะ ติดตรงไหนก็เล่ามาได้เลย กบจะไม่เฉลยให้ทั้งก้อน แต่จะถามกลับทีละขั้นจนเธอเห็นทางเอง ถ้าอยากได้ตัวช่วยมากขึ้น กดขอคำใบ้ด้านล่างได้ทีละระดับ",
};

function Turn({ message }: { message: TutorChatMessage }) {
  const jaokob = message.role === "jaokob";
  const tier = TIERS.find((t) => t.tier === message.tier);
  return (
    <li className="jk-turn" data-role={message.role} data-state={message.state}>
      <span className="jk-who">
        {jaokob && message.state === "celebrating" && <JaoKobLotusMark />}
        {jaokob ? "เจ้ากบ" : "คุณ"}
        {tier && <span>{tier.label}</span>}
      </span>
      {message.text ? (
        <p className="jk-bubble">{message.text}</p>
      ) : (
        <p className="jk-bubble" data-pending="">
          {STATE_LABEL.thinking}
        </p>
      )}
    </li>
  );
}

const { font, motion, radiusPx } = tokens;
const ease = motion.ease;
const drawer = `${motion.durationMs.drawer}ms`;
const popover = `${motion.durationMs.popover}ms`;
// Breakpoints and sizes: DESIGN_SYSTEM.md §3.4 and §4. Colors stay CSS variables for light/dark.
const CSS = `
.jk-pill{position:fixed;right:16px;bottom:16px;z-index:40;width:56px;height:56px;padding:0;overflow:hidden;cursor:pointer;border-radius:28px;border:1px solid var(--color-border-hairline);background:var(--color-bg-raised)}
.jk-pill img{width:56px;height:56px}
.jk-backdrop{display:none;position:fixed;inset:0;z-index:39;background:var(--color-bg-deepest);opacity:0.6}
.jk-dock{position:fixed;inset:auto 0 0 0;z-index:40;display:flex;flex-direction:column;gap:12px;height:40vh;padding:12px 16px 16px;overflow-y:auto;box-sizing:border-box;border:1px solid var(--color-border-hairline);border-radius:${radiusPx.panel}px ${radiusPx.panel}px 0 0;background:var(--color-bg-surface);color:var(--color-text-primary);font-family:${font.sans};font-size:14px;line-height:20px;animation:jk-enter ${drawer} ${ease}}
.jk-dock[hidden]{display:none}
.jk-dock[data-sheet="full"]{height:85vh}
.jk-dock[data-state="listening"]{border-color:var(--color-accent-primary)}
.jk-dock[data-state="circuit-alert"]{border:2px solid var(--color-semantic-error)}
.jk-dock[data-reduced-motion="true"]{animation:none}
@keyframes jk-enter{from{opacity:0;transform:translateY(${motion.risePx}px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.jk-dock{animation:none}}
.jk-head{display:flex;align-items:flex-end;gap:12px;border-bottom:1px solid var(--color-border-hairline)}
.jk-portrait{position:relative;flex:none;width:96px;height:80px;overflow:hidden}
/* Eye line 24 px (36 px on the wide header) down the frame leaves headroom above the childhood sprite's crown. */
.jk-portrait img{position:absolute;left:0;top:calc(24px - var(--jaokob-eye-anchor) * 96px);width:96px;height:96px}
@media (max-width:767px){
.jk-dock[data-keyboard-open="true"] .jk-portrait{width:48px;height:48px;border-radius:24px}
.jk-dock[data-keyboard-open="true"] .jk-portrait img{top:calc(14px - var(--jaokob-eye-anchor) * 48px);width:48px;height:48px}
.jk-head{position:sticky;top:-12px;z-index:1;background:var(--color-bg-surface)}
.jk-dock[data-sheet="peek"] .jk-defense{display:none}
.jk-backdrop[data-sheet="full"]{display:block}
}
.jk-title{flex:1;min-width:0;padding-bottom:8px}
.jk-title h2{margin:0;font-size:16px;line-height:24px;font-weight:600}
.jk-status{display:flex;align-items:center;gap:8px;margin:0;color:var(--color-text-secondary)}
.jk-meta{margin:0;font-family:${font.mono};font-size:12px;line-height:16px;color:var(--color-text-muted)}
.jk-btn{min-width:44px;min-height:44px;padding:0 12px;border-radius:${radiusPx.control}px;border:1px solid var(--color-border-hairline);background:var(--color-bg-raised);color:var(--color-text-primary);font:inherit;cursor:pointer;transition:background-color 150ms ${ease},border-color 150ms ${ease}}
.jk-btn:hover:not(:disabled){border-color:var(--color-border-strong)}
.jk-btn:active{transform:scale(0.98)}
.jk-pill:focus-visible,.jk-btn:focus-visible,.jk-pin:focus-visible,.jk-form textarea:focus-visible{outline:2px solid var(--color-accent-primary);outline-offset:2px}
.jk-btn:disabled{cursor:not-allowed;color:var(--color-text-muted)}
.jk-btn[aria-pressed="true"]{border-color:var(--color-accent-primary);background:var(--color-accent-tint)}
.jk-tiers{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;min-width:0;margin:0;padding:0;border:0}
.jk-tiers legend{padding:0 0 4px;font-size:12px;line-height:16px;color:var(--color-text-secondary)}
/* Every tier sets on two even lines (step, then name), so no label wraps alone at 360 px. */
.jk-tiers .jk-btn{display:grid;align-content:center;justify-items:center;gap:0;min-height:44px;padding:4px;line-height:16px}
.jk-tiers .jk-btn span{display:block}
.jk-tiers .jk-step{font-family:${font.mono};font-size:12px;color:var(--color-text-muted)}
.jk-reply{margin:0;white-space:pre-wrap}
.jk-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
.jk-thread{flex:1 1 auto;min-height:64px;display:flex;flex-direction:column;gap:12px;margin:0;padding:4px 0;list-style:none;overflow-y:auto;overscroll-behavior:contain}
.jk-thread:focus-visible{outline:2px solid var(--color-accent-primary);outline-offset:2px}
.jk-turn{display:grid;justify-items:start;gap:4px;max-width:88%;animation:jk-turn ${popover} ${ease}}
.jk-turn[data-role="learner"]{align-self:flex-end;justify-items:end}
.jk-who{display:flex;align-items:center;gap:8px;font-size:12px;line-height:16px;color:var(--color-text-muted)}
.jk-bubble{margin:0;padding:8px 12px;border-radius:${radiusPx.card}px ${radiusPx.card}px ${radiusPx.card}px ${radiusPx.chip}px;background:var(--color-bg-raised);font-size:15px;line-height:24px;white-space:pre-wrap;overflow-wrap:anywhere}
.jk-turn[data-role="learner"] .jk-bubble{border-radius:${radiusPx.card}px ${radiusPx.card}px ${radiusPx.chip}px ${radiusPx.card}px;background:var(--color-accent-tint)}
.jk-turn[data-state="circuit-alert"] .jk-bubble{box-shadow:inset 0 0 0 1px var(--color-semantic-error)}
.jk-bubble[data-pending]{color:var(--color-text-muted)}
@keyframes jk-turn{from{opacity:0;transform:translateY(${motion.risePx}px)}to{opacity:1;transform:none}}
.jk-dock[data-reduced-motion="true"] .jk-turn{animation:none}
@media (prefers-reduced-motion:reduce){.jk-turn{animation:none}}
.jk-rubric{margin:0;padding-left:20px;color:var(--color-text-secondary)}
.jk-form{display:flex;gap:8px;margin-top:auto}
.jk-form textarea{flex:1;min-height:44px;padding:8px 12px;resize:vertical;border-radius:${radiusPx.control}px;border:1px solid var(--color-border-hairline);background:var(--color-bg-canvas);color:inherit;font:inherit}
.jk-error{margin:0;color:var(--color-semantic-error)}
.jk-pins{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0;color:var(--color-semantic-error)}
.jk-pin{display:inline-flex;align-items:center;min-height:44px;padding:4px 8px;border-radius:${radiusPx.chip}px;border:1px solid var(--color-semantic-error);background:var(--color-bg-surface);color:var(--color-text-primary);font-family:${font.mono};font-size:12px;line-height:16px}
button.jk-pin{cursor:pointer;transition:background-color 150ms ${ease}}
button.jk-pin:hover{background:var(--color-bg-raised)}
@media (min-width:768px){
.jk-dock{inset:0 0 0 auto;width:360px;height:100dvh;border-radius:0;border-width:0 0 0 1px}
.jk-dock[data-state="circuit-alert"]{border-width:2px}
.jk-backdrop{display:block}
.jk-size{display:none}
.jk-portrait{width:140px;height:112px}
.jk-portrait img{top:calc(36px - var(--jaokob-eye-anchor) * 140px);width:140px;height:140px}
.jk-btn{min-height:36px}
.jk-pin{min-height:32px}
}
@media (prefers-reduced-transparency:reduce){.jk-backdrop{opacity:1}}
@media (min-width:1280px){.jk-dock{position:sticky;inset:0 auto auto auto}.jk-backdrop{display:none}}
`;

/**
 * The layouts with a backdrop over the workbench are modal: the tablet drawer, and the phone sheet
 * once it is full height. The 40vh phone peek and the desktop pane stay beside the work.
 */
const TABLET_QUERY = "(min-width: 768px) and (max-width: 1279px)";
const PHONE_QUERY = "(max-width: 767px)";
const FOCUSABLE = "button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [href]";
/** An on-screen keyboard takes far more of the visual viewport than browser chrome does. */
const KEYBOARD_PX = 150;

export function JaoKobTutorDock(props: JaoKobTutorDockProps) {
  const { mascotState, hintTier, audioEnabled, reducedMotion, reply } = props;
  const [open, setOpen] = useState(props.defaultOpen ?? false);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [layout, setLayout] = useState<"phone" | "tablet" | "desktop">("desktop");
  const [keyboard, setKeyboard] = useState(false);
  const panelId = useId();
  const titleId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  /** Set when a close hands focus to the workbench (a pin, the defense panel) instead of taking it back. */
  const skipReturnFocus = useRef(false);
  /** Set when a circuit-alert opens the pane by itself: the learner keeps typing where they were. */
  const skipOpenFocus = useRef(false);
  const mounted = useRef(false);
  const threadRef = useRef<HTMLOListElement>(null);
  const pinned = useRef(true);
  // -1, so the first render counts as a new turn and opens on the welcome's first line.
  const seen = useRef(-1);

  const defense = mascotState === "professor-mode";
  const sheet = expanded || defense ? "full" : "peek";
  const modal = layout === "tablet" || (layout === "phone" && sheet === "full");
  const thread = props.messages;
  const announced = reply ?? thread?.findLast((m) => m.role === "jaokob")?.text;

  const toggle = (next: boolean) => {
    if (next) {
      const active = document.activeElement;
      returnTo.current = active instanceof HTMLElement && active !== document.body ? active : null;
    }
    setOpen(next);
  };
  /** Escape or Alt+J pressed in the editor beside an open pane: focus stays there. */
  const closeByKey = () => {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      !panelRef.current?.contains(active)
    )
      returnTo.current = active;
    toggle(false);
  };

  useEffect(() => {
    const tablet = window.matchMedia(TABLET_QUERY);
    const phone = window.matchMedia(PHONE_QUERY);
    const sync = () => setLayout(tablet.matches ? "tablet" : phone.matches ? "phone" : "desktop");
    sync();
    tablet.addEventListener("change", sync);
    phone.addEventListener("change", sync);
    return () => {
      tablet.removeEventListener("change", sync);
      phone.removeEventListener("change", sync);
    };
  }, []);

  // A defense started outside the dock (the lesson's own button) while the phone sheet or tablet
  // drawer is open: step aside so the defense panel stays in view and keeps its focus.
  const wasDefense = useRef(defense);
  useEffect(() => {
    const started = defense && !wasDefense.current;
    wasDefense.current = defense;
    if (started && open && layout !== "desktop") {
      skipReturnFocus.current = true;
      setOpen(false);
    }
  }, [defense, open, layout]);

  // A hazard brings the desktop pane out by itself. The tablet and phone layouts would cover the
  // controls the learner is using, so there the pill only changes its portrait.
  const hazard = mascotState === "circuit-alert";
  const wasHazard = useRef(hazard);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the transition into circuit-alert opens the pane, never a later close or resize
  useEffect(() => {
    const started = hazard && !wasHazard.current;
    wasHazard.current = hazard;
    if (!started || open || layout !== "desktop") return;
    skipOpenFocus.current = true;
    toggle(true);
  }, [hazard]);

  /** Closes a modal layout so focus can move to the workbench, without taking it back on close. */
  const handOff = () => {
    if (!modal) return;
    skipReturnFocus.current = true;
    setOpen(false);
  };

  // A mobile keyboard shrinks the visual viewport, not the layout one; scale factors out pinch-zoom.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const sync = () =>
      setKeyboard(window.innerHeight - viewport.height * viewport.scale > KEYBOARD_PX);
    sync();
    viewport.addEventListener("resize", sync);
    return () => viewport.removeEventListener("resize", sync);
  }, []);

  /** Keeps Tab and Shift+Tab inside the open modal drawer (W3C APG modal dialog pattern). */
  function trapTab(event: KeyboardEvent) {
    const panel = panelRef.current;
    if (!panel) return;
    // .jk-size (expand) is display:none on the tablet drawer; on the phone it is a real stop.
    const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => layout !== "tablet" || !el.classList.contains("jk-size"),
    );
    const active = document.activeElement;
    const edge = event.shiftKey ? items[0] : items.at(-1);
    if (!panel.contains(active) || active === edge) {
      event.preventDefault();
      (event.shiftKey ? items.at(-1) : items[0])?.focus();
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Another modal (the pronunciation popover, the lesson drawer) owns the keyboard while it is open.
      const otherModal = [...document.querySelectorAll('[aria-modal="true"]')].some((el) => el !== panelRef.current);
      if (otherModal) return;
      // event.code: macOS turns Alt+J into "∆" in event.key.
      if (event.altKey && event.code === "KeyJ") {
        event.preventDefault();
        if (open) closeByKey();
        else toggle(true);
      } else if (event.key === "Escape" && open) closeByKey();
      else if (event.key === "Tab" && open && modal) trapTab(event);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Opening focuses the chat input; closing returns focus to where the learner was (the code editor).
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (open) {
      if (skipOpenFocus.current) skipOpenFocus.current = false;
      else inputRef.current?.focus();
    } else if (skipReturnFocus.current) skipReturnFocus.current = false;
    else (returnTo.current?.isConnected ? returnTo.current : pillRef.current)?.focus();
  }, [open]);

  // A new turn scrolls into view: to the bottom when it fits, else to its first line so it reads
  // from the start. A streaming turn keeps following the bottom only while the learner stays
  // there; scrolling up to reread stops it until the next turn.
  useEffect(() => {
    const count = thread?.length ?? 0;
    const fresh = count > seen.current;
    seen.current = count;
    const el = threadRef.current;
    const last = el?.lastElementChild;
    if (!el || !last) return;
    if (fresh) {
      const top = last.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
      el.scrollTop = Math.min(el.scrollHeight - el.clientHeight, top);
    } else if (pinned.current) el.scrollTop = el.scrollHeight;
  });

  useEffect(() => {
    if (!audioEnabled || !CUE_STATES.has(mascotState)) return;
    // Autoplay may be refused before the first gesture; the cue is optional, so ignore that.
    new Audio(CLICK_URL).play().catch(() => {});
  }, [mascotState, audioEnabled]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    setSending(true);
    setFailed(false);
    try {
      await props.onSendMessage(message);
      // The learner may have typed the next message while this one was in flight: keep it.
      setDraft((current) => (current.trim() === message ? "" : current));
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  }

  // Enter sends, Shift+Enter breaks the line; never while an input method is composing.
  function onDraftKey(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <>
      <style href="cp-jaokob-dock" precedence="default">
        {CSS}
      </style>
      <button
        ref={pillRef}
        type="button"
        className="jk-pill"
        hidden={open}
        aria-expanded={open}
        aria-controls={panelId}
        aria-keyshortcuts="Alt+J"
        aria-label="เปิดแผงเจ้ากบ (Alt+J)"
        onClick={() => toggle(true)}
      >
        <JaoKobPortrait state={mascotState} facing={props.facing} size={56} />
      </button>
      {open && (
        <div className="jk-backdrop" data-sheet={sheet} aria-hidden="true" onClick={() => toggle(false)} />
      )}
      <div
        ref={panelRef}
        id={panelId}
        className="jk-dock"
        hidden={!open}
        // One element in both modes, so the draft survives a breakpoint change.
        {...(modal
          ? { role: "dialog", "aria-modal": open || undefined, "aria-labelledby": titleId }
          : { role: "complementary", "aria-labelledby": titleId })}
        data-state={mascotState}
        data-sheet={sheet}
        data-reduced-motion={reducedMotion}
        data-keyboard-open={keyboard || undefined}
        data-track-id={props.trackId}
        data-lesson-id={props.lessonId}
      >
        <header className="jk-head">
          <div className="jk-portrait">
            <JaoKobPortrait state={mascotState} facing={props.facing} size={140} />
          </div>
          <div className="jk-title">
            <h2 id={titleId}>เจ้ากบ</h2>
            <p className="jk-status">
              {mascotState === "celebrating" && <JaoKobLotusMark />}
              {STATE_LABEL[mascotState]}
            </p>
            <p className="jk-meta">
              {hintTier ? `ใช้คำใบ้ไปแล้ว ${hintTier} จาก 3 ขั้น` : "ยังไม่ได้ใช้คำใบ้"}
            </p>
          </div>
          <button
            type="button"
            className="jk-btn jk-size"
            aria-pressed={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            ขยายแผง
          </button>
          <button
            type="button"
            className="jk-btn"
            aria-keyshortcuts="Escape"
            aria-label="ปิดแผงเจ้ากบ (Escape)"
            onClick={() => toggle(false)}
          >
            ปิด
          </button>
        </header>

        {thread ? (
          <>
            <ol
              ref={threadRef}
              className="jk-thread"
              // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable thread must take focus so the keyboard can scroll it
              tabIndex={0}
              aria-label="บทสนทนากับเจ้ากบ"
              onScroll={(event) => {
                const el = event.currentTarget;
                pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32;
              }}
            >
              {(thread.length ? thread : [WELCOME]).map((message) => (
                <Turn key={message.id} message={message} />
              ))}
            </ol>
            <p className="jk-sr" aria-live="polite" aria-atomic="true">
              {announced}
            </p>
          </>
        ) : (
          <p className="jk-reply" aria-live="polite" aria-atomic="true">
            {reply}
          </p>
        )}

        {mascotState === "circuit-alert" && props.alertPins?.length ? (
          <div className="jk-pins" role="alert">
            <span>ขาที่ต้องตรวจก่อนจ่ายไฟ:</span>
            {props.alertPins.map((gpio) =>
              props.onFocusPin ? (
                <button
                  key={gpio}
                  type="button"
                  className="jk-pin"
                  aria-label={`ไปที่ขา GPIO ${gpio} บนโต๊ะทดลอง`}
                  onClick={() => {
                    // A modal layout's backdrop covers the bench this pin jumps to, so it steps aside.
                    handOff();
                    props.onFocusPin?.(gpio);
                  }}
                >
                  GPIO {gpio}
                </button>
              ) : (
                <span key={gpio} className="jk-pin">
                  GPIO {gpio}
                </span>
              ),
            )}
          </div>
        ) : null}

        {defense && (
          <ol className="jk-rubric" aria-label="เกณฑ์ Professor Defense">
            {RUBRIC.map((axis) => (
              <li key={axis}>{axis}</li>
            ))}
          </ol>
        )}

        <fieldset className="jk-tiers">
          <legend>ขอคำใบ้ทีละขั้น</legend>
          {TIERS.map(({ tier, label }) => (
            <button
              key={tier}
              type="button"
              className="jk-btn"
              aria-pressed={hintTier === tier}
              disabled={tier > hintTier + 1}
              onClick={() => props.onRequestHint(tier)}
            >
              <span className="jk-step">{label.slice(0, label.indexOf(":") + 1)}</span>{" "}
              <span>{label.slice(label.indexOf(":") + 2)}</span>
            </button>
          ))}
        </fieldset>

        {/* Hidden in the short mobile sheet; the full sheet and the lesson's defense section keep it. */}
        <button
          type="button"
          className="jk-btn jk-defense"
          disabled={defense}
          onClick={() => {
            handOff();
            props.onStartProfessorDefense();
          }}
        >
          เริ่มสอบอธิบายกลับ
        </button>

        <form className="jk-form" onSubmit={send}>
          <textarea
            ref={inputRef}
            name="tutor-message"
            rows={2}
            aria-label="ข้อความถึงเจ้ากบ"
            placeholder="เล่าให้เจ้ากบฟังว่าติดตรงไหน"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onDraftKey}
          />
          <button type="submit" className="jk-btn" disabled={sending || !draft.trim()}>
            ส่ง
          </button>
        </form>
        {failed && (
          <p className="jk-error" role="status">
            ส่งไม่สำเร็จ ข้อความยังอยู่ ลองส่งอีกครั้งได้
          </p>
        )}
      </div>
    </>
  );
}
