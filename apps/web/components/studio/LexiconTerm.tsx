"use client";

import type { LexiconEntry } from "@cp/curriculum-schema";
import { Volume2Icon } from "lucide-react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { pickLocalVoice, pickVoice } from "@/lib/speech-voice";

const RATES = [1, 0.75] as const;
/** Shown while getVoices() is still empty: the browser then speaks en-US with its own default voice. */
const SYSTEM_VOICE = "ค่าเริ่มต้นของระบบ (en-US)";

/** What the popover shows of a term; the Peek registry carries exactly these fields. */
type TermView = Pick<
  LexiconEntry,
  "termEn" | "partOfSpeech" | "ipa" | "thaiPhonetic" | "literalRootTh" | "csMeaningTh" | "historyNoteTh"
>;

/** Web Speech playback of one term while its popover is open: voice choice, one local fallback, progress. */
export function useTermSpeech(text: string, open: boolean) {
  const [rate, setRate] = useState<(typeof RATES)[number]>(1);
  const [progress, setProgress] = useState(0);
  const [speech, setSpeech] = useState<boolean | null>(null);
  const [voiceName, setVoiceName] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  /** Chromium drops the events of an utterance nothing references, and can cut its audio short. */
  const active = useRef<SpeechSynthesisUtterance>(null);
  /** Callbacks of an older reading compare their number with this one and stay silent. */
  const playSeq = useRef(0);
  const isSpeaking = useRef(false);

  /** Re-reads the device's voices; null means they have loaded and none is eligible (W4-10). */
  const syncVoice = useCallback(() => {
    const voices = window.speechSynthesis.getVoices();
    const voice = pickVoice(voices);
    setVoiceName(voice?.name ?? (voices.length === 0 ? SYSTEM_VOICE : null));
    return voice ?? (voices.length === 0 ? undefined : null);
  }, []);

  // Voices load late in Chrome (voiceschanged), so pick on mount, on every change, on open and at play time.
  useEffect(() => {
    if (!("speechSynthesis" in window)) return setSpeech(false);
    setSpeech(true);
    const synth = window.speechSynthesis;
    syncVoice();
    synth.addEventListener("voiceschanged", syncVoice);
    return () => synth.removeEventListener("voiceschanged", syncVoice);
  }, [syncVoice]);
  // Closing or unmounting stops a reading, but only this term's: cancel() is global to the page.
  useEffect(() => {
    if (!open) return;
    return () => {
      if (!isSpeaking.current) return;
      isSpeaking.current = false;
      playSeq.current++;
      setProgress(0);
      window.speechSynthesis.cancel();
    };
  }, [open]);

  function play() {
    const voice = syncVoice();
    // No eligible voice: speaking anyway would fall back to the browser default, often a novelty one.
    if (voice === null) return;
    setFailed(false);
    speak(voice, true);
  }

  function speak(voice: SpeechSynthesisVoice | undefined, mayFallBack: boolean) {
    const synth = window.speechSynthesis;
    const seq = ++playSeq.current;
    const utterance = new SpeechSynthesisUtterance(text);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? "en-US";
    utterance.rate = rate;
    utterance.pitch = 1;
    const length = Math.max(1, text.length);
    // Cloud voices such as Google US English send no boundary events: start and end still move the bar.
    utterance.onstart = () => {
      if (seq === playSeq.current) setProgress((p) => Math.max(p, 0.15));
    };
    utterance.onboundary = (event) => {
      if (seq !== playSeq.current) return;
      setProgress((p) => Math.max(p, Math.min(1, (event.charIndex + (event.charLength || 1)) / length)));
    };
    utterance.onend = () => {
      if (seq !== playSeq.current) return;
      isSpeaking.current = false;
      setProgress(1);
    };
    utterance.onerror = ({ error }) => {
      if (seq !== playSeq.current) return;
      isSpeaking.current = false;
      setProgress(0);
      if (error === "canceled" || error === "interrupted") return;
      const local = mayFallBack ? pickLocalVoice(synth.getVoices(), voice?.name) : undefined;
      if (!local) return setFailed(true);
      setVoiceName(local.name);
      speak(local, false);
    };
    active.current = utterance;
    isSpeaking.current = true;
    setProgress(0.02);
    if (synth.speaking || synth.pending) synth.cancel();
    // Chromium can stay paused after an earlier reading, and would then queue this one in silence.
    synth.resume?.();
    synth.speak(utterance);
  }

  /** On open: voices may have changed since mount, and an old failure is no longer news. */
  function refresh() {
    if (speech) syncVoice();
    setFailed(false);
  }

  return { rate, setRate, progress, speech, voiceName, failed, play, refresh };
}

export function TermTitle({ entry }: { entry: TermView }) {
  return (
    <span className="flex items-baseline gap-2">
      <span className="font-mono text-lg font-medium">{entry.termEn}</span>
      <span className="rounded-[4px] border border-hairline px-2 font-mono text-xs text-ink-muted">
        {entry.partOfSpeech}
      </span>
    </span>
  );
}

/** The 6 layers of a term, shared by the lexicon popover and the Peek preview. */
export function TermBody({ entry, speech: tts }: { entry: TermView; speech: ReturnType<typeof useTermSpeech> }) {
  const { rate, setRate, progress, speech, voiceName, failed, play } = tts;
  return (
    <dl className="grid gap-4 text-sm leading-[22px]">
      <div>
        <dt className="sr-only">คำอ่าน IPA และคำอ่านไทย</dt>
        <dd className="flex flex-wrap items-baseline gap-x-3">
          <span className="font-mono text-base">{entry.ipa}</span>
          <span className="font-thai-looped text-base text-ink-secondary">
            {entry.thaiPhonetic}
          </span>
        </dd>
      </div>
      <div>
        <dt className="sr-only">เสียงอ่าน</dt>
        <dd className="grid gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={play}
              disabled={!speech || !voiceName}
              className="inline-flex min-h-11 items-center gap-2 rounded-[8px] border border-hairline-strong bg-raised px-3 font-medium transition-colors duration-150 hover:border-accent disabled:cursor-not-allowed disabled:text-ink-muted focus-visible:outline-2 focus-visible:outline-accent md:min-h-9"
            >
              <Volume2Icon size={16} strokeWidth={1.5} aria-hidden />
              ฟังเสียง
            </button>
            <fieldset className="flex gap-1">
              <legend className="sr-only">ความเร็วเสียง</legend>
              {RATES.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={rate === value}
                  onClick={() => setRate(value)}
                  className="min-h-11 rounded-[8px] px-3 font-mono text-xs tabular-nums text-ink-secondary transition-colors duration-150 hover:bg-raised aria-pressed:bg-tint aria-pressed:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent md:min-h-9"
                >
                  {value.toFixed(2).replace(/0$/, "")}x
                </button>
              ))}
            </fieldset>
          </div>
          <div className="h-0.5 bg-hairline" aria-hidden="true">
            <div
              className="h-full origin-left bg-accent transition-transform duration-150"
              style={{ transform: `scaleX(${progress})` }}
            />
          </div>
          {speech && voiceName && (
            <p className="text-xs text-ink-muted">เสียงอ่าน: {voiceName}</p>
          )}
          {speech && !voiceName && (
            <p className="text-xs text-ink-muted">อุปกรณ์นี้ยังไม่มีเสียงอ่านภาษาอังกฤษที่เหมาะสม</p>
          )}
          {failed && (
            <p role="alert" className="text-xs text-warn">
              เล่นเสียงไม่สำเร็จ ลองกดฟังอีกครั้ง หรือตรวจระดับเสียงของเครื่อง
            </p>
          )}
          {speech === false && (
            <p className="text-xs text-ink-muted">เบราว์เซอร์นี้ไม่มีระบบอ่านออกเสียง</p>
          )}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-ink-muted">รากศัพท์</dt>
        <dd>{entry.literalRootTh}</dd>
      </div>
      <div>
        <dt className="text-xs text-ink-muted">ความหมายในงานจริง</dt>
        <dd>{entry.csMeaningTh}</dd>
      </div>
      <div>
        <dt className="text-xs text-ink-muted">ที่มา</dt>
        <dd className="text-ink-secondary">{entry.historyNoteTh}</dd>
      </div>
    </dl>
  );
}

/**
 * A lexicon term with the signature dashed underline; it opens the 6-layer pronunciation popover
 * (DESIGN_SYSTEM.md §3.2). Audio is Web Speech in Phase 1; pre-generated TTS lands in Phase 3.
 */
export function LexiconTerm({ entry, children }: { entry: LexiconEntry; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const speech = useTermSpeech(entry.termEn, open);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={() => {
          speech.refresh();
          setOpen(true);
        }}
        aria-haspopup="dialog"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[4px] px-1 font-mono text-sm text-link underline decoration-dashed decoration-1 underline-offset-4 transition-colors duration-150 hover:bg-tint focus-visible:outline-2 focus-visible:outline-accent md:min-h-8 md:min-w-0"
      >
        {children ?? entry.termEn}
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        variant="popover"
        anchor={trigger.current}
        title={<TermTitle entry={entry} />}
      >
        <TermBody entry={entry} speech={speech} />
      </Dialog>
    </>
  );
}

/** The lesson's lexicon by id, handed down to wherever the lesson body places <Term />. */
export const LexiconContext = createContext<ReadonlyMap<string, LexiconEntry>>(new Map());

/** <Term id="binary" /> in a lesson body opens the same popover; an unknown id reads as plain text. */
export function Term({ id, children }: { id: string; children?: ReactNode }) {
  const entry = useContext(LexiconContext).get(id);
  return entry ? <LexiconTerm entry={entry}>{children}</LexiconTerm> : (children ?? id);
}
