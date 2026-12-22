import { type Firmware, FirmwareError, flashVerifiedFirmware, SERIAL_BAUD, verifyFirmware } from "./firmware.ts";
import { createLineBuffer } from "./line-buffer.ts";

/** The parts of the Web Serial API used here; TypeScript's DOM library does not ship them. */
export interface SerialPortLike {
  readonly readable: ReadableStream<Uint8Array> | null;
  readonly writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
}
export interface SerialLike {
  requestPort(): Promise<SerialPortLike>;
}

export type SerialState = "idle" | "opening" | "monitoring" | "closing" | "flashing";

/** Monitor and flasher both need the port alone, so each starts from idle and only from idle. */
const NEXT: Record<SerialState, readonly SerialState[]> = {
  idle: ["opening", "flashing"],
  opening: ["monitoring", "closing", "idle"],
  monitoring: ["closing"],
  closing: ["idle"],
  flashing: ["idle"],
};

export interface SerialSnapshot {
  state: SerialState;
  lines: readonly string[];
  /** Older lines were dropped to keep the monitor bounded. */
  truncated: boolean;
  /** Percent written while flashing, else null. */
  progress: number | null;
  /** Chip the last successful flash wrote to. */
  flashed: string | null;
  /** Thai text for the last failure, cleared by the next action. */
  error: string | null;
}

export interface SerialSession {
  subscribe(listener: () => void): () => void;
  getSnapshot(): SerialSnapshot;
  /** Asks for a port and opens the 115200 baud monitor. Must run inside a click. */
  connect(): Promise<void>;
  /**
   * Stops the monitor and frees the port; safe at any time, more than once. A flash that has started
   * writing runs to its end, because stopping it halfway would leave the board without a program.
   */
  disconnect(): Promise<void>;
  /** Checks the image, asks for a port and flashes it. Must run inside a click. */
  flash(firmware: Firmware): Promise<void>;
  clear(): void;
}

/** Noise at reset errors the stream and a fresh reader recovers; this many in a row with no data does not. */
const MAX_READ_FAILURES = 20;
/** The monitor repaints at most this often, however many chunks arrive. */
const PAINT_MS = 100;

const nameOf = (error: unknown) => (error instanceof Error ? error.name : "");

/** Thai text for a failed port request or open; null when the learner just closed the port picker. */
function portError(error: unknown): string | null {
  if (nameOf(error) === "NotFoundError") return null;
  return "เปิดพอร์ตไม่ได้ อาจมีโปรแกรมอื่นใช้พอร์ตนี้อยู่ เช่น Serial Monitor ของ Arduino IDE ให้ปิดก่อนแล้วลองใหม่";
}

export function createSerialSession(serial: SerialLike): SerialSession {
  const listeners = new Set<() => void>();
  const buffer = createLineBuffer();
  let snapshot: SerialSnapshot = {
    state: "idle",
    lines: [],
    truncated: false,
    progress: null,
    flashed: null,
    error: null,
  };
  let paint: ReturnType<typeof setTimeout> | undefined;
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  /** The monitor's read loop; settles after its port is closed. */
  let running: Promise<void> = Promise.resolve();
  let cancelled = false;

  const emit = (patch: Partial<SerialSnapshot>) => {
    clearTimeout(paint);
    paint = undefined;
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) listener();
  };
  const go = (state: SerialState, patch: Partial<SerialSnapshot> = {}) => {
    if (!NEXT[snapshot.state].includes(state))
      throw new Error(`serial session cannot go from ${snapshot.state} to ${state}`);
    emit({ ...patch, state });
  };
  const output = () => ({ lines: buffer.lines(), truncated: buffer.truncated });

  /** Reads until cancelled or the board goes away, then releases the lock and closes the port. */
  async function monitor(port: SerialPortLike) {
    const decoder = new TextDecoder();
    let failures = 0;
    while (port.readable && !cancelled && failures <= MAX_READ_FAILURES) {
      const current = port.readable.getReader();
      reader = current;
      try {
        for (;;) {
          const { value, done } = await current.read();
          if (done) break;
          failures = 0;
          buffer.push(decoder.decode(value, { stream: true }));
          paint ??= setTimeout(() => emit(output()), PAINT_MS);
        }
      } catch {
        // A framing or break error ends this stream only; port.readable then offers a new one.
      } finally {
        reader = null;
        current.releaseLock();
      }
      failures++;
    }
    if (snapshot.state === "monitoring") go("closing");
    await port.close().catch(() => {});
    go("idle", {
      ...output(),
      error: cancelled ? null : "การเชื่อมต่อกับบอร์ดหลุด ให้ตรวจสาย USB แล้วเชื่อมต่อใหม่",
    });
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,

    async connect() {
      if (snapshot.state !== "idle") return;
      cancelled = false;
      buffer.clear();
      go("opening", { ...output(), error: null, flashed: null });
      let port: SerialPortLike;
      try {
        port = await serial.requestPort();
        if (cancelled) return go("idle");
        await port.open({ baudRate: SERIAL_BAUD });
      } catch (error) {
        return go("idle", { error: portError(error) });
      }
      // The learner may have left while the port was opening.
      if (cancelled) {
        go("closing");
        await port.close().catch(() => {});
        return go("idle");
      }
      go("monitoring");
      running = monitor(port);
    },

    async disconnect() {
      cancelled = true;
      if (snapshot.state === "monitoring") {
        go("closing");
        await reader?.cancel().catch(() => {});
      }
      await running;
    },

    async flash(firmware) {
      if (snapshot.state !== "idle") return;
      cancelled = false;
      go("flashing", { progress: 0, error: null, flashed: null });
      let port: SerialPortLike;
      try {
        await verifyFirmware(firmware);
        port = await serial.requestPort();
      } catch (error) {
        return go("idle", {
          progress: null,
          error: error instanceof FirmwareError ? error.message : portError(error),
        });
      }
      if (cancelled) return go("idle", { progress: null });
      try {
        const { chip } = await flashVerifiedFirmware({
          ...firmware,
          port,
          onProgress: (progress) => emit({ progress }),
        });
        go("idle", { progress: null, flashed: chip });
      } catch (error) {
        go("idle", {
          progress: null,
          error:
            error instanceof FirmwareError
              ? error.message
              : `แฟลชไม่สำเร็จ ให้กดปุ่ม BOOT บนบอร์ดค้างไว้แล้วลองใหม่ (${error instanceof Error ? error.message : String(error)})`,
        });
      }
    },

    clear() {
      buffer.clear();
      emit(output());
    },
  };
}
