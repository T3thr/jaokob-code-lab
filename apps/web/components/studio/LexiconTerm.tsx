"use client";

import type { LexiconEntry } from "@cp/curriculum-schema";
import { Volume2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { pickVoice } from "@/lib/speech-voice";

const RATES = [1, 0.75] as const;

/**
 * A lexicon term with the signature dashed underline; it opens the 6-layer pronunciation popover
 * (DESIGN_SYSTEM.md §3.2). Audio is Web Speech in Phase 1; pre-generated TTS lands in Phase 3.
 */
export function LexiconTerm({ entry }: { entry: LexiconEntry }) {
  const [open, setOpen] = useState(false);
  const [rate, setRate] = useState<(typeof RATES)[number]>(1);
  const [progress, setProgress] = useState(0);
  const [speech, setSpeech] = useState<boolean | null>(null);
  const [voiceName, setVoiceName] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  // Voices load late in Chrome (voiceschanged), so pick on mount, on every change, and at play time.
  useEffect(() => {
    if (!("speechSynthesis" in window)) return setSpeech(false);
    setSpeech(true);
    const synth = window.speechSynthesis;
    const sync = () => setVoiceName(pickVoice(synth.getVoices())?.name ?? null);
    sync();
    synth.addEventListener("voiceschanged", sync);
    return () => synth.removeEventListener("voiceschanged", sync);
  }, []);
  // Closing the popover stops a reading that is still going.
  useEffect(() => {
    if (!open && speech) window.speechSynthesis.cancel();
  }, [open, speech]);

  function play() {
    const synth = window.speechSynthesis;
    synth.cancel();
    const voice = pickVoice(synth.getVoices());
    setVoiceName(voice?.name ?? null);
    // No eligible voice: speaking anyway would fall back to the browser default, often a novelty one.
    if (!voice) return;
    const utterance = new SpeechSynthesisUtterance(entry.termEn);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = rate;
    utterance.pitch = 1;
    const length = Math.max(1, entry.termEn.length);
    // Cloud voices such as Google US English send no boundary events: start and end still move the bar.
    utterance.onstart = () => setProgress((p) => Math.max(p, 0.15));
    utterance.onboundary = (event) =>
      setProgress((p) => Math.max(p, Math.min(1, (event.charIndex + (event.charLength || 1)) / length)));
    utterance.onend = () => setProgress(1);
    utterance.onerror = () => setProgress(0);
    setProgress(0.02);
    synth.speak(utterance);
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[4px] px-1 font-mono text-sm text-link underline decoration-dashed decoration-1 underline-offset-4 transition-colors duration-150 hover:bg-tint focus-visible:outline-2 focus-visible:outline-accent md:min-h-8 md:min-w-0"
      >
        {entry.termEn}
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        variant="popover"
        anchor={trigger.current}
        title={
          <span className="flex items-baseline gap-2">
            <span className="font-mono text-lg font-medium">{entry.termEn}</span>
            <span className="rounded-[4px] border border-hairline px-2 font-mono text-xs text-ink-muted">
              {entry.partOfSpeech}
            </span>
          </span>
        }
      >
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
      </Dialog>
    </>
  );
}
