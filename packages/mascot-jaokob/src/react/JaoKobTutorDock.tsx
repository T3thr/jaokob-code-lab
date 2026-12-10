"use client";

import tokens from "@cp/design-tokens/tokens.json" with { type: "json" };
import { type CSSProperties, type FormEvent, useEffect, useId, useRef, useState } from "react";
import {
  type Facing,
  type MascotState,
  type PortraitFile,
  resolveSprite,
} from "../state-machine.ts";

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
  /** Latest JaoKob reply, announced through aria-live="polite". */
  reply?: string;
  /** GPIO pins behind a circuit-alert, from TutorResponse.referenced_pins. */
  alertPins?: number[];
  /** Jump the workbench to a pin; without it the pins show as plain tags. */
  onFocusPin?: (gpio: number) => void;
}

// Static URLs so every bundler copies the files; the exhaustive Record fails typecheck on a missing pose.
const SPRITE_URL: Record<PortraitFile, string> = {
  "adult-neutral-left.webp": new URL("../../assets/adult-neutral-left.webp", import.meta.url).href,
  "adult-neutral-right.webp": new URL("../../assets/adult-neutral-right.webp", import.meta.url)
    .href,
  "adult-observant-right.webp": new URL("../../assets/adult-observant-right.webp", import.meta.url)
    .href,
  "adult-determined-right.webp": new URL(
    "../../assets/adult-determined-right.webp",
    import.meta.url,
  ).href,
  "childhood-neutral-left.webp": new URL(
    "../../assets/childhood-neutral-left.webp",
    import.meta.url,
  ).href,
  "childhood-neutral-right.webp": new URL(
    "../../assets/childhood-neutral-right.webp",
    import.meta.url,
  ).href,
  "childhood-curious-right.webp": new URL(
    "../../assets/childhood-curious-right.webp",
    import.meta.url,
  ).href,
};
const LOTUS_URL = new URL("../../assets/lotus-mark.svg", import.meta.url).href;
const CLICK_URL = new URL("../../assets/decision-soft-click.mp3", import.meta.url).href;

const STATE_LABEL: Record<MascotState, string> = {
  idle: "พร้อมช่วย",
  listening: "กำลังฟัง",
  thinking: "กำลังตรวจร่องรอย...",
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

const { font, motion, radiusPx } = tokens;
const ease = motion.ease;
const drawer = `${motion.durationMs.drawer}ms`;
// Breakpoints and sizes: DESIGN_SYSTEM.md §3.4 and §4. Colors stay CSS variables for light/dark.
// shortcut: the mobile sheet always shows the 48 px avatar, swap it on keyboard open via visualViewport in Batch 1.7
const CSS = `
.jk-pill{position:fixed;right:16px;bottom:16px;z-index:40;width:56px;height:56px;padding:0;overflow:hidden;cursor:pointer;border-radius:28px;border:1px solid var(--color-border-hairline);background:var(--color-bg-raised)}
.jk-pill img{width:56px;height:56px}
.jk-backdrop{display:none}
.jk-dock{position:fixed;inset:auto 0 0 0;z-index:40;display:flex;flex-direction:column;gap:12px;height:40vh;padding:12px 16px 16px;overflow-y:auto;box-sizing:border-box;border:1px solid var(--color-border-hairline);border-radius:${radiusPx.panel}px ${radiusPx.panel}px 0 0;background:var(--color-bg-surface);color:var(--color-text-primary);font-family:${font.sans};font-size:14px;line-height:20px;animation:jk-enter ${drawer} ${ease}}
.jk-dock[hidden]{display:none}
.jk-dock[data-sheet="full"]{height:85vh}
.jk-dock[data-state="listening"]{border-color:var(--color-accent-primary)}
.jk-dock[data-state="circuit-alert"]{border:2px solid var(--color-semantic-error)}
.jk-dock[data-reduced-motion="true"]{animation:none}
@keyframes jk-enter{from{opacity:0;transform:translateY(${motion.risePx}px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.jk-dock{animation:none}}
.jk-head{display:flex;align-items:flex-end;gap:12px;border-bottom:1px solid var(--color-border-hairline)}
.jk-portrait{position:relative;flex:none;width:48px;height:48px;overflow:hidden;border-radius:24px}
.jk-portrait img{position:absolute;left:0;top:calc(12px - var(--jaokob-eye-anchor) * 48px);width:48px;height:48px}
.jk-title{flex:1;min-width:0;padding-bottom:8px}
.jk-title h2{margin:0;font-size:16px;line-height:24px;font-weight:600}
.jk-status{display:flex;align-items:center;gap:8px;margin:0;color:var(--color-text-secondary)}
.jk-meta{margin:0;font-family:${font.mono};font-size:12px;line-height:16px;color:var(--color-text-muted)}
.jk-btn{min-height:44px;padding:0 12px;border-radius:${radiusPx.control}px;border:1px solid var(--color-border-hairline);background:var(--color-bg-raised);color:var(--color-text-primary);font:inherit;cursor:pointer;transition:background-color 150ms ${ease},border-color 150ms ${ease}}
.jk-btn:hover:not(:disabled){border-color:var(--color-border-strong)}
.jk-btn:active{transform:scale(0.98)}
.jk-pill:focus-visible,.jk-btn:focus-visible,.jk-pin:focus-visible,.jk-form textarea:focus-visible{outline:2px solid var(--color-accent-primary);outline-offset:2px}
.jk-btn:disabled{cursor:not-allowed;color:var(--color-text-muted)}
.jk-btn[aria-pressed="true"]{border-color:var(--color-accent-primary);background:var(--color-accent-tint)}
.jk-tiers{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;min-width:0;margin:0;padding:0;border:0}
.jk-tiers legend{padding:0 0 4px;font-size:12px;line-height:16px;color:var(--color-text-secondary)}
.jk-reply{margin:0;white-space:pre-wrap}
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
.jk-backdrop{display:block;position:fixed;inset:0;z-index:39;background:var(--color-bg-deepest);opacity:0.6}
.jk-size{display:none}
.jk-portrait{width:140px;height:112px;border-radius:0}
.jk-portrait img{top:calc(28px - var(--jaokob-eye-anchor) * 140px);width:140px;height:140px}
.jk-btn{min-height:36px}
.jk-pin{min-height:32px}
}
@media (prefers-reduced-transparency:reduce){.jk-backdrop{opacity:1}}
@media (min-width:1280px){.jk-dock{position:sticky;inset:0 auto auto auto}.jk-backdrop{display:none}}
`;

/** Only the tablet drawer is modal: it is the one layout with a backdrop over the workbench. */
const MODAL_QUERY = "(min-width: 768px) and (max-width: 1279px)";
const FOCUSABLE = "button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [href]";

export function JaoKobTutorDock(props: JaoKobTutorDockProps) {
  const { mascotState, hintTier, audioEnabled, reducedMotion, reply } = props;
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [modal, setModal] = useState(false);
  const panelId = useId();
  const titleId = useId();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const mounted = useRef(false);

  const sprite = resolveSprite(mascotState, props.facing);
  const defense = mascotState === "professor-mode";

  const toggle = (next: boolean) => {
    if (next) {
      const active = document.activeElement;
      returnTo.current = active instanceof HTMLElement && active !== document.body ? active : null;
    }
    setOpen(next);
  };

  useEffect(() => {
    const query = window.matchMedia(MODAL_QUERY);
    const sync = () => setModal(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  /** Keeps Tab and Shift+Tab inside the open modal drawer (W3C APG modal dialog pattern). */
  function trapTab(event: KeyboardEvent) {
    const panel = panelRef.current;
    if (!panel) return;
    // .jk-size is display:none at every modal width, so it can never take focus there.
    const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => !el.classList.contains("jk-size"),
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
      // event.code: macOS turns Alt+J into "∆" in event.key.
      if (event.altKey && event.code === "KeyJ") {
        event.preventDefault();
        toggle(!open);
      } else if (event.key === "Escape" && open) toggle(false);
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
    if (open) inputRef.current?.focus();
    else (returnTo.current?.isConnected ? returnTo.current : pillRef.current)?.focus();
  }, [open]);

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

  const anchor = { "--jaokob-eye-anchor": sprite.eyeAnchorFromTop } as CSSProperties;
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
        <img src={SPRITE_URL[sprite.file]} alt="" width={56} height={56} />
      </button>
      {open && <div className="jk-backdrop" aria-hidden="true" onClick={() => toggle(false)} />}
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
        data-sheet={expanded || defense ? "full" : "peek"}
        data-reduced-motion={reducedMotion}
      >
        <header className="jk-head">
          <div className="jk-portrait" style={anchor}>
            <img
              src={SPRITE_URL[sprite.file]}
              alt=""
              width={140}
              height={140}
              data-facing={sprite.facing}
            />
          </div>
          <div className="jk-title">
            <h2 id={titleId}>เจ้ากบ</h2>
            <p className="jk-status">
              {mascotState === "celebrating" && (
                <img src={LOTUS_URL} alt="" width={16} height={16} />
              )}
              {STATE_LABEL[mascotState]}
            </p>
            <p className="jk-meta">
              {props.trackId} · {props.lessonId}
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

        <p className="jk-reply" aria-live="polite" aria-atomic="true">
          {reply}
        </p>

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
                  onClick={() => props.onFocusPin?.(gpio)}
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
              {label}
            </button>
          ))}
        </fieldset>

        <button
          type="button"
          className="jk-btn"
          disabled={defense}
          onClick={props.onStartProfessorDefense}
        >
          เริ่มสอบอธิบายกลับ
        </button>

        <form className="jk-form" onSubmit={send}>
          <textarea
            ref={inputRef}
            rows={2}
            aria-label="ข้อความถึงเจ้ากบ"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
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
