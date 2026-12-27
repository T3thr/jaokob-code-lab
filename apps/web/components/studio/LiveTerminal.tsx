"use client";

import type { InputKind, InputReply, RunResult } from "@cp/code-runner";
import { type ClipboardEvent, Fragment, type KeyboardEvent, useEffect, useEffectEvent, useId, useRef, useState } from "react";

/** A line the learner typed, and how much the program had printed when it asked for it. */
export interface Echo {
  at: number;
  text: string;
}

/** Keys that put no character in a text field, as the codes Windows getch() returns for them. */
const KEY_CODES: Partial<Record<string, string>> = { Enter: "\r", Escape: "\x1b", Backspace: "\b" };

const WAITING: Record<InputKind, string> = {
  line: "โปรแกรมหยุดรอข้อมูลอยู่ พิมพ์แล้วกด Enter ได้เลย",
  key: "โปรแกรมหยุดรอให้กดปุ่มหนึ่งครั้ง ปุ่มไหนก็ได้ ไม่ต้องกด Enter ตาม และตัวที่กดจะไม่ขึ้นบนจอ",
};

/**
 * A console like the one Code::Blocks opens: output, the lines typed into it, and a caret where the
 * program waits. The caret is a real text field, so it blinks, and a phone brings up its keyboard.
 */
export function LiveTerminal({
  result,
  echoes,
  running,
  waiting,
  onReply,
  onStop,
}: {
  result: RunResult | null;
  echoes: readonly Echo[];
  running: boolean;
  /** A new object for each pause; null while the program computes or none runs. */
  waiting: RunResult["inputRequest"] | null;
  onReply: (reply: InputReply) => void;
  onStop: () => void;
}) {
  const [draft, setDraft] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const tookFocus = useRef(false);
  const id = useId();
  const stdout = result?.stdout ?? "";
  const stopped = result?.diagnostics.some(({ code }) => code === "cancelled");

  function send(reply: InputReply, rest = "") {
    if (!waiting) return;
    setDraft(rest);
    onReply(reply);
  }

  const follow = useEffectEvent(() => {
    if (waiting) {
      // A dialog over the page keeps the keyboard (W4-03).
      if (document.querySelector('[aria-modal="true"]')) return;
      box.current?.scrollIntoView?.({ block: "nearest" });
      input.current?.focus();
      tookFocus.current = true;
      // Typed while the program was still computing: getch() takes it now.
      if (waiting.kind === "key" && draft) send({ text: draft });
    } else if (!running) {
      setDraft("");
      // The field is gone: keep the reader's place in the terminal, unless they moved on.
      if (tookFocus.current && document.activeElement === document.body) box.current?.focus({ preventScroll: true });
      tookFocus.current = false;
    }
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: each pause is a new object, followed once
  useEffect(() => follow(), [waiting, running]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.ctrlKey && !event.altKey && !event.metaKey) {
      // event.code: a Thai layout types another letter on these keys. With text selected, Ctrl+C copies.
      const { selectionStart, selectionEnd } = event.currentTarget;
      if (event.code === "KeyC" && selectionStart === selectionEnd) {
        event.preventDefault();
        onStop();
      } else if (event.code === "KeyD") {
        event.preventDefault();
        send({ text: draft, eof: true });
      }
      return;
    }
    if (waiting?.kind === "line" && event.key === "Enter") return send({ text: `${draft}\n` });
    const code = KEY_CODES[event.key];
    if (waiting?.kind !== "key" || code === undefined || event.altKey || event.metaKey) return;
    // This Escape goes to the program, so it must not close the tutor pane as well. Tab still leaves the field.
    event.preventDefault();
    event.stopPropagation();
    // An Enter still held down from the line before is not a new key.
    if (!event.repeat) send({ text: code });
  }

  /** A text field would join pasted lines into one, so whole lines go in as they are. */
  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text").replace(/\r\n?/g, "\n");
    const end = text.lastIndexOf("\n") + 1;
    if (waiting?.kind !== "line" || end === 0) return;
    event.preventDefault();
    send({ text: draft + text.slice(0, end) }, text.slice(end));
  }

  const control =
    "inline-flex min-h-11 items-center rounded-[8px] border border-hairline-strong bg-raised px-3 text-sm font-medium transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 md:min-h-10";

  return (
    <div ref={box} tabIndex={-1} data-slot="live-terminal" className="grid min-w-0 grid-cols-1 gap-2 text-sm outline-none">
      {/* Above the screen, so a 900 px window shows both before any scrolling. */}
      <div className="flex min-h-11 flex-wrap items-center gap-2 md:min-h-10">
        <p id={`${id}-status`} role="status" className="min-w-0 flex-1 basis-60 leading-6 text-ink-secondary">
          {waiting
            ? WAITING[waiting.kind]
            : running
              ? "โปรแกรมกำลังทำงาน"
              : stopped
                ? "หยุดโปรแกรมแล้ว ถ้าอยากเริ่มใหม่ก็กดรันอีกครั้ง"
                : "กดรัน แล้วพิมพ์ตอบโปรแกรมในจอนี้ได้เลย"}
        </p>
        {running && (
          <div className="flex gap-2">
            <button type="button" onClick={onStop} title="Ctrl+C" className={control}>
              หยุดโปรแกรม
            </button>
            <button
              type="button"
              onClick={() => send({ text: draft, eof: true })}
              disabled={!waiting}
              title="Ctrl+D"
              className={control}
            >
              ส่ง EOF
            </button>
          </div>
        )}
      </div>
      {/* A label, so a tap anywhere on the screen puts the caret back in the field. */}
      <label
        htmlFor={running ? `${id}-input` : undefined}
        className="block max-h-96 min-h-32 cursor-text overflow-y-auto rounded-[8px] bg-deepest p-3 font-mono leading-6 wrap-anywhere whitespace-pre-wrap"
      >
        <span role="log" aria-label="จอของโปรแกรม" data-slot="live-screen">
          {echoes.map(({ at, text }, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: typed lines are a time-ordered log
            <Fragment key={i}>
              {stdout.slice(echoes[i - 1]?.at ?? 0, at)}
              <span className="text-link">{text}</span>
            </Fragment>
          ))}
          {stdout.slice(echoes.at(-1)?.at ?? 0)}
        </span>
        {running && (
          <input
            ref={input}
            id={`${id}-input`}
            type="text"
            name="live-input"
            aria-label="พิมพ์ตอบโปรแกรม"
            aria-describedby={`${id}-status`}
            aria-keyshortcuts="Control+C Control+D"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={draft}
            onChange={({ target: { value } }) => {
              if (waiting?.kind === "key" && value) send({ text: value });
              else setDraft(value);
            }}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            style={{ width: `${Math.max(draft.length + 2, 8)}ch` }}
            // On a phone the field is 44 px tall but takes one line of the screen.
            className="-my-3 h-12 max-w-full bg-transparent align-baseline text-link caret-accent outline-none md:my-0 md:h-6"
          />
        )}
      </label>
      {running && (
        <p className="text-xs leading-5 text-ink-muted">EOF คือสัญญาณบอกโปรแกรมว่าไม่มีข้อมูลให้อ่านแล้ว</p>
      )}
    </div>
  );
}
