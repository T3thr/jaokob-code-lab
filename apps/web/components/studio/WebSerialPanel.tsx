"use client";

import {
  checkWebSerialSupport,
  createSerialSession,
  FLASH_OFFSETS,
  type FlashOffset,
  MAX_FIRMWARE_BYTES,
  SERIAL_BAUD,
  type SerialLike,
  type SerialSession,
  type SerialSupport,
  sha256Hex,
} from "@cp/circuit-sim/serial";
import { type ReactNode, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

const EVIDENCE = [
  { tier: "E1", color: "text-pass", textTh: "ข้อความจาก Serial Monitor ในแท็บนี้ อ่านจากบอร์ดจริงที่เสียบอยู่" },
  { tier: "E3", color: "text-warn", textTh: "แท็บบอร์ด ESP32 และผลตรวจชุดทดสอบ คำนวณจากเครื่องจำลองในเบราว์เซอร์" },
  { tier: "E4", color: "text-ink-muted", textTh: "โค้ดที่ยังไม่ได้รันที่ไหนเลย ถือว่ายังไม่ได้ทดสอบ" },
] as const;

const OFFSETS: Record<FlashOffset, { label: string; fileTh: string }> = {
  [FLASH_OFFSETS[0]]: { label: "0x10000", fileTh: "ตัวโปรแกรม (.ino.bin)" },
  [FLASH_OFFSETS[1]]: { label: "0x0", fileTh: "ไฟล์รวม bootloader (.ino.merged.bin)" },
};

const button =
  "inline-flex min-h-11 items-center rounded-[8px] border border-hairline-strong bg-raised px-3 text-sm font-medium transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";
const field =
  "min-h-11 w-full min-w-0 rounded-[8px] border border-hairline bg-canvas px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-accent";

type Picked = { name: string; data: Uint8Array; sha256: string };

/** Newest output stays in view unless the reader has scrolled up. */
function MonitorOutput({ lines }: { lines: readonly string[] }) {
  const box = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll after every new batch of lines
  useEffect(() => {
    if (box.current && pinned.current) box.current.scrollTop = box.current.scrollHeight;
  }, [lines]);
  return (
    <div
      ref={box}
      role="log"
      aria-label="ข้อความจากบอร์ดจริง"
      aria-live="off"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard
      tabIndex={0}
      onScroll={(event) => {
        const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
        pinned.current = scrollHeight - scrollTop - clientHeight < 24;
      }}
      className="h-60 overflow-auto whitespace-pre rounded-[8px] bg-deepest p-3 font-mono text-sm focus-visible:outline-2 focus-visible:outline-accent"
    >
      {lines.join("\n")}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-3 border-t border-hairline pt-4">
      <h4 className="text-sm font-medium">{title}</h4>
      {children}
    </section>
  );
}

function SerialControls({ session }: { session: SerialSession }) {
  const { state, lines, truncated, progress, flashed, error } = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getSnapshot,
  );
  const [picked, setPicked] = useState<Picked | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [offset, setOffset] = useState<FlashOffset>(FLASH_OFFSETS[0]);
  const [expected, setExpected] = useState("");
  /** Only the latest file choice may land: reading and hashing are async. */
  const choice = useRef(0);
  const id = useId();
  const monitoring = state === "monitoring" || state === "closing";
  const flashing = state === "flashing";

  // Leaving the lesson frees the port.
  useEffect(() => () => void session.disconnect(), [session]);

  async function pick(file: File | undefined) {
    const turn = ++choice.current;
    setPicked(null);
    setFileError(null);
    if (!file) return;
    if (file.size > MAX_FIRMWARE_BYTES) return setFileError("ไฟล์นี้ใหญ่เกิน 4 MiB");
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      const sha256 = await sha256Hex(data);
      if (turn === choice.current) setPicked({ name: file.name, data, sha256 });
    } catch {
      if (turn === choice.current) setFileError("อ่านไฟล์นี้ไม่ได้ ให้เลือกไฟล์ใหม่");
    }
  }

  return (
    <>
      <Section title={`Serial Monitor ${SERIAL_BAUD} baud`}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={button}
            disabled={state !== "idle" && state !== "monitoring"}
            onClick={() => void (monitoring ? session.disconnect() : session.connect())}
          >
            {monitoring ? "ตัดการเชื่อมต่อ" : state === "opening" ? "กำลังเชื่อมต่อ" : "เชื่อมต่อบอร์ด"}
          </button>
          <button type="button" className={button} disabled={!lines.length} onClick={() => session.clear()}>
            ล้างข้อความ
          </button>
          {monitoring && <span className="font-mono text-xs text-pass">E1 · กำลังอ่านจากบอร์ดจริง</span>}
        </div>
        <MonitorOutput lines={lines} />
        {truncated && (
          <p className="text-xs leading-5 text-ink-muted">
            แสดงเฉพาะข้อความล่าสุด ไม่เกิน 500 บรรทัดหรือ 64 KiB
          </p>
        )}
      </Section>

      <Section title="แฟลชเฟิร์มแวร์ที่คอมไพล์แล้ว">
        <label className="grid gap-2 text-sm">
          <span>ไฟล์ .bin (ไม่เกิน 4 MiB)</span>
          <input
            type="file"
            name="firmware"
            accept=".bin"
            disabled={flashing}
            onChange={(event) => void pick(event.target.files?.[0])}
            className={field}
          />
        </label>
        {picked && (
          <p className="font-mono text-xs leading-5 break-all text-ink-muted">
            {picked.name} · {picked.data.length.toLocaleString("en-US")} ไบต์ · SHA-256 {picked.sha256}
          </p>
        )}
        <label className="grid gap-2 text-sm">
          <span>ตำแหน่งในแฟลช</span>
          <select
            name="flash-offset"
            value={offset}
            disabled={flashing}
            onChange={(event) =>
              setOffset(FLASH_OFFSETS.find((o) => o === Number(event.target.value)) ?? FLASH_OFFSETS[0])
            }
            className={field}
          >
            {FLASH_OFFSETS.map((o) => (
              <option key={o} value={o}>
                {OFFSETS[o].label} · {OFFSETS[o].fileTh}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm">
          <span>SHA-256 จากผู้สอน (ไม่บังคับ)</span>
          <input
            type="text"
            name="expected-sha256"
            value={expected}
            disabled={flashing}
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => setExpected(event.target.value)}
            className={`${field} font-mono`}
          />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={button}
            disabled={!picked || state !== "idle"}
            aria-describedby={`${id}-flash-help`}
            onClick={() =>
              picked && void session.flash({ data: picked.data, offset, sha256: expected.trim() || undefined })
            }
          >
            {flashing ? "กำลังแฟลช" : "แฟลชลงบอร์ด"}
          </button>
          {progress !== null && (
            <>
              <progress aria-label="ความคืบหน้าการแฟลช" max={100} value={progress} className="accent-accent" />
              <span className="font-mono text-xs tabular-nums">{progress}%</span>
            </>
          )}
        </div>
        <p id={`${id}-flash-help`} className="text-xs leading-5 text-ink-muted">
          การแฟลชจะเขียนทับโปรแกรมเดิมบนบอร์ด ต้องตัดการเชื่อมต่อ Serial Monitor ก่อน และห้ามถอดสายจนกว่าจะเสร็จ
        </p>
      </Section>

      <p role="status" className="text-sm leading-6">
        {flashed && (
          <span className="text-pass">
            ส่งเฟิร์มแวร์ลง {flashed} ครบแล้ว เปิด Serial Monitor ดูว่าโปรแกรมทำงานจริงหรือเปล่า
          </span>
        )}
        {(error ?? fileError) && <span className="text-danger">{error ?? fileError}</span>}
      </p>
    </>
  );
}

/**
 * The real board over USB (DR-W6-004). Only the monitor's own output is E1; nothing here feeds the lesson
 * checks, which stay on the simulator (E3).
 */
export function WebSerialPanel() {
  const [support, setSupport] = useState<SerialSupport | null>(null);
  const [session, setSession] = useState<SerialSession | null>(null);

  // The browser decides this, so it is unknown until after hydration.
  useEffect(() => {
    const next = checkWebSerialSupport();
    setSupport(next);
    if (next.supported)
      setSession(createSerialSession((navigator as Navigator & { serial: SerialLike }).serial));
  }, []);

  return (
    <div className="grid grid-cols-1 gap-4">
      <h3 className="font-medium">บอร์ดจริงผ่านสาย USB</h3>
      <dl className="grid gap-2 text-sm leading-6">
        {EVIDENCE.map(({ tier, color, textTh }) => (
          <div key={tier} className="flex items-start gap-3">
            <dt
              className={`shrink-0 rounded-[4px] border border-hairline px-2 font-mono text-xs leading-6 ${color}`}
            >
              {tier}
            </dt>
            <dd className="text-ink-secondary">{textTh}</dd>
          </div>
        ))}
      </dl>
      {support && !support.supported && (
        <p role="status" className="rounded-[8px] bg-raised px-3 py-2 text-sm leading-6 text-warn">
          {support.messageTh}
        </p>
      )}
      {session && <SerialControls session={session} />}
      <Section title="ใช้โค้ดที่แก้เองกับบอร์ดจริง">
        <p className="text-sm leading-6 text-ink-secondary">
          หน้านี้คอมไพล์สเก็ตช์ .ino เป็นไฟล์ .bin ให้ไม่ได้ ให้คอมไพล์ด้วย Arduino IDE หรือ arduino-cli ที่ติดตั้ง
          ESP32 Core 3.x แล้วนำไฟล์ .bin มาแฟลชที่นี่
        </p>
        <code className="block overflow-x-auto whitespace-nowrap rounded-[8px] bg-deepest p-3 font-mono text-xs leading-5">
          arduino-cli compile --fqbn esp32:esp32:esp32 --output-dir build .
        </code>
      </Section>
    </div>
  );
}
