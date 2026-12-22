// Web Serial (DR-W6-004) against a fake port built on real web streams, so lock leaks surface as real errors.
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkWebSerialSupport,
  createLineBuffer,
  createSerialSession,
  type FlashOffset,
  flashPercent,
  flashVerifiedFirmware,
  MAX_SERIAL_BYTES,
  type SerialPortLike,
  type SerialState,
  sha256Hex,
  verifyFirmware,
} from "./index.ts";

const esptool = vi.hoisted(() => ({
  loaded: vi.fn(),
  calls: [] as string[],
  options: undefined as Record<string, unknown> | undefined,
  flash: undefined as
    | { fileArray: { data: Uint8Array; address: number }[]; reportProgress: (f: number, w: number, t: number) => void }
    | undefined,
  chip: "ESP32",
  main: vi.fn(async () => "ESP32-D0WD-V3"),
  writeFlash: vi.fn(async () => {}),
  disconnect: vi.fn(async () => {}),
}));
vi.mock("esptool-js", () => {
  esptool.loaded();
  return {
    Transport: class {
      disconnect() {
        esptool.calls.push("disconnect");
        return esptool.disconnect();
      }
    },
    ESPLoader: class {
      chip = { CHIP_NAME: esptool.chip };
      constructor(options: Record<string, unknown>) {
        esptool.options = options;
      }
      main() {
        esptool.calls.push("main");
        return esptool.main();
      }
      writeFlash(options: NonNullable<typeof esptool.flash>) {
        esptool.calls.push("writeFlash");
        esptool.flash = options;
        return esptool.writeFlash();
      }
      async after(mode: string) {
        esptool.calls.push(`after:${mode}`);
      }
    },
  };
});

beforeEach(() => {
  esptool.calls.length = 0;
  esptool.chip = "ESP32";
  esptool.flash = undefined;
});
afterEach(() => vi.clearAllMocks());

/** Follows the spec: an errored or closed stream is replaced on the next `readable`, and close() needs free locks. */
function fakePort() {
  const log: string[] = [];
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
  let stream: ReadableStream<Uint8Array> | null = null;
  let open = false;
  let stale = false;
  const port: SerialPortLike = {
    get readable() {
      if (!open) return null;
      if (!stream || stale) {
        stale = false;
        stream = new ReadableStream<Uint8Array>({
          start(c) {
            controller = c;
          },
          cancel() {
            log.push("cancel");
            stale = true;
          },
        });
      }
      return stream;
    },
    writable: null,
    async open({ baudRate }) {
      log.push(`open:${baudRate}`);
      open = true;
    },
    async close() {
      if (stream?.locked) throw new TypeError("cannot close a locked port");
      log.push("close");
      open = false;
    },
  };
  return {
    port,
    log,
    send: (text: string | Uint8Array) =>
      controller?.enqueue(typeof text === "string" ? new TextEncoder().encode(text) : text),
    fail(name: string) {
      stale = true;
      controller?.error(Object.assign(new Error(name), { name }));
    },
    unplug() {
      open = false;
      controller?.error(Object.assign(new Error("lost"), { name: "NetworkError" }));
    },
  };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));
const track = (session: ReturnType<typeof createSerialSession>) => {
  const states: SerialState[] = [];
  session.subscribe(() => {
    const { state } = session.getSnapshot();
    if (states.at(-1) !== state) states.push(state);
  });
  return states;
};

/** A minimal image header: magic at `at`, chip id 12 bytes later. */
const image = (at = 0, chipId = 0, length = at + 64) => {
  const data = new Uint8Array(length).fill(0xff);
  data.fill(0, at, at + 24);
  data[at] = 0xe9;
  data[at + 12] = chipId;
  return data;
};

describe("checkWebSerialSupport", () => {
  const chrome = (version: number, extra = {}) => ({
    isSecureContext: true,
    navigator: { userAgent: `Mozilla/5.0 (Macintosh) Chrome/${version}.0.0.0 Safari/537.36`, serial: {}, ...extra },
  });
  const reason = (env: Parameters<typeof checkWebSerialSupport>[0]) => {
    const support = checkWebSerialSupport(env);
    if (!support.supported) expect(support.messageTh).toMatch(/^[^\u2014]*\p{Script=Thai}[^\u2014]*$/u);
    return support.supported || support.reason;
  };

  it("accepts desktop Chromium 89 and up on a secure page", () => {
    expect(reason(chrome(89))).toBe(true);
    expect(reason(chrome(150, { userAgentData: { mobile: false, brands: [{ brand: "Chromium", version: "150" }] } }))).toBe(true);
  });

  it("names why everything else is unsupported", () => {
    expect(reason({ ...chrome(150), isSecureContext: false })).toBe("insecure-context");
    expect(reason(chrome(88))).toBe("old-chromium");
    expect(reason(chrome(150, { serial: undefined }))).toBe("blocked");
    expect(reason(chrome(150, { userAgentData: { mobile: true } }))).toBe("mobile");
    expect(reason(chrome(150, { userAgent: "Mozilla/5.0 (Linux; Android 16) Chrome/150.0 Mobile Safari/537.36" }))).toBe("mobile");
    const safari = "Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15";
    const firefox = "Mozilla/5.0 (Macintosh; rv:150.0) Gecko/20100101 Firefox/150.0";
    for (const userAgent of [safari, firefox])
      expect(reason({ isSecureContext: true, navigator: { userAgent } })).toBe("not-chromium");
    expect(reason({})).toBe("insecure-context");
  });
});

describe("line buffer", () => {
  it("joins chunks, strips CRLF and shows the unfinished line", () => {
    const buffer = createLineBuffer();
    buffer.push("boot\r");
    buffer.push("\nte");
    buffer.push("mp=25");
    expect(buffer.lines()).toEqual(["boot", "temp=25"]);
    expect(buffer.truncated).toBe(false);
  });

  it("keeps the newest 500 lines", () => {
    const buffer = createLineBuffer();
    for (let i = 0; i < 1200; i++) buffer.push(`line ${i}\n`);
    expect(buffer.lines()).toHaveLength(500);
    expect(buffer.lines()[0]).toBe("line 700");
    expect(buffer.truncated).toBe(true);
    buffer.push("open");
    expect(buffer.lines()).toHaveLength(500);
    buffer.clear();
    expect(buffer.lines()).toEqual([]);
    expect(buffer.truncated).toBe(false);
  });

  it("keeps at most 64 KiB in UTF-8, even with no newline or one huge chunk", () => {
    const size = (lines: string[]) => new TextEncoder().encode(lines.join("\n")).length;
    const stream = createLineBuffer();
    for (let i = 0; i < 300; i++) stream.push("ก".repeat(400));
    expect(size(stream.lines())).toBeLessThanOrEqual(MAX_SERIAL_BYTES);
    expect(stream.truncated).toBe(true);
    const chunk = createLineBuffer();
    chunk.push(`${"x".repeat(5_000_000)}END`);
    expect(size(chunk.lines())).toBeLessThanOrEqual(MAX_SERIAL_BYTES);
    expect(chunk.lines().at(-1)?.endsWith("END")).toBe(true);
  });
});

describe("serial monitor session", () => {
  it("walks idle → opening → monitoring → closing → idle, cancelling and unlocking before close()", async () => {
    const { port, log, send } = fakePort();
    const session = createSerialSession({ requestPort: async () => port });
    const states = track(session);
    await session.connect();
    expect(session.getSnapshot().state).toBe("monitoring");
    send("Temp ");
    send("25\r\nnext");
    await settle();
    await session.disconnect();
    expect(states).toEqual(["opening", "monitoring", "closing", "idle"]);
    expect(log).toEqual(["open:115200", "cancel", "close"]);
    expect(session.getSnapshot()).toMatchObject({ lines: ["Temp 25", "next"], error: null });
    await session.disconnect();
    await session.connect();
    expect(session.getSnapshot()).toMatchObject({ state: "monitoring", lines: [] });
    await session.disconnect();
  });

  it("repaints on a timer, not once per chunk", async () => {
    vi.useFakeTimers();
    try {
      const { port, send } = fakePort();
      const session = createSerialSession({ requestPort: async () => port });
      await session.connect();
      const listener = vi.fn();
      session.subscribe(listener);
      for (let i = 0; i < 50; i++) send(`${i}\n`);
      await vi.advanceTimersByTimeAsync(99);
      expect(listener).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(listener).toHaveBeenCalledOnce();
      expect(session.getSnapshot().lines).toHaveLength(50);
      await session.disconnect();
    } finally {
      vi.useRealTimers();
    }
  });

  it("recovers from a framing error, and stops when errors never end", async () => {
    const fake = fakePort();
    const session = createSerialSession({ requestPort: async () => fake.port });
    await session.connect();
    fake.fail("FramingError");
    await settle();
    fake.send("after noise\n");
    await settle();
    expect(session.getSnapshot().state).toBe("monitoring");
    await session.disconnect();
    expect(session.getSnapshot().lines).toEqual(["after noise"]);

    const closed = {
      ...fake.port,
      open: async () => {},
      close: async () => {},
      get readable() {
        return new ReadableStream<Uint8Array>({ start: (c) => c.error(new Error("always")) });
      },
    };
    const broken = createSerialSession({ requestPort: async () => closed });
    await broken.connect();
    await settle();
    expect(broken.getSnapshot()).toMatchObject({ state: "idle", error: expect.stringContaining("หลุด") });
  });

  it("returns to idle with a message when the board is unplugged", async () => {
    const { port, unplug } = fakePort();
    const session = createSerialSession({ requestPort: async () => port });
    await session.connect();
    unplug();
    await settle();
    expect(session.getSnapshot()).toMatchObject({ state: "idle", error: expect.stringContaining("สาย USB") });
  });

  it("stays quiet when the picker is dismissed, and explains a busy port", async () => {
    const dismissed = Object.assign(new Error("none"), { name: "NotFoundError" });
    const session = createSerialSession({ requestPort: () => Promise.reject(dismissed) });
    await session.connect();
    expect(session.getSnapshot()).toMatchObject({ state: "idle", error: null });
    const busy = { ...fakePort().port, open: () => Promise.reject(new Error("busy")) };
    const second = createSerialSession({ requestPort: async () => busy });
    await second.connect();
    expect(second.getSnapshot()).toMatchObject({ state: "idle", error: expect.stringContaining("Arduino IDE") });
  });

  it("leaves no port open when the learner leaves during the picker or during open()", async () => {
    const early = fakePort();
    let pick: (port: SerialPortLike) => void = () => {};
    const first = createSerialSession({ requestPort: () => new Promise((resolve) => (pick = resolve)) });
    const picking = first.connect();
    await first.disconnect();
    pick(early.port);
    await picking;
    expect(first.getSnapshot().state).toBe("idle");
    expect(early.log).toEqual([]);

    const late = fakePort();
    let opened: () => void = () => {};
    const slow: SerialPortLike = {
      ...late.port,
      open: () => new Promise((resolve) => (opened = resolve)),
      close: async () => void late.log.push("close"),
    };
    const second = createSerialSession({ requestPort: async () => slow });
    const opening = second.connect();
    await settle();
    await second.disconnect();
    opened();
    await opening;
    expect(second.getSnapshot().state).toBe("idle");
    expect(late.log).toEqual(["close"]);
  });

  it("never runs the monitor and the flasher together", async () => {
    const { port } = fakePort();
    const requestPort = vi.fn(async () => port);
    const session = createSerialSession({ requestPort });
    await session.connect();
    await session.flash({ data: image(), offset: 0x10000 });
    expect(requestPort).toHaveBeenCalledOnce();
    expect(esptool.calls).toEqual([]);
    await session.disconnect();

    let finish: () => void = () => {};
    esptool.writeFlash.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const flashing = session.flash({ data: image(), offset: 0x10000 });
    await vi.waitFor(() => expect(esptool.calls).toContain("writeFlash"));
    await session.connect();
    expect(session.getSnapshot().state).toBe("flashing");
    expect(requestPort).toHaveBeenCalledTimes(2);
    finish();
    await flashing;
    expect(session.getSnapshot()).toMatchObject({ state: "idle", flashed: "ESP32-D0WD-V3", progress: null });
  });
});

describe("firmware checks", () => {
  const rejects = (data: Uint8Array, offset: number, message: string, sha256?: string) =>
    expect(verifyFirmware({ data, offset: offset as FlashOffset, sha256 })).rejects.toThrow(message);

  it("accepts an app image at 0x10000 and a merged image, whose bootloader sits at 0x1000, at 0x0", async () => {
    await expect(verifyFirmware({ data: image(), offset: 0x10000 })).resolves.toBeUndefined();
    await expect(verifyFirmware({ data: image(0x1000), offset: 0x0 })).resolves.toBeUndefined();
  });

  it("points a file at the offset it belongs to", async () => {
    await rejects(image(), 0x0, "0x10000");
    await rejects(image(0x1000), 0x10000, "ให้เลือกตำแหน่ง 0x0");
  });

  it("rejects empty, oversized, foreign and wrong-chip files, and unknown offsets", async () => {
    await rejects(new Uint8Array(), 0x10000, "ว่างเปล่า");
    await rejects(new Uint8Array([1, 2, 3]), 0x10000, "0xE9");
    await rejects(image(0, 9), 0x10000, "ชิปรุ่นอื่น");
    await rejects(image(), 0x8000, "0x10000 หรือ 0x0");
    await rejects(image(0, 0, 4 * 1024 * 1024 + 1), 0x10000, "4 MiB");
    await rejects(image(0, 0, 4 * 1024 * 1024 - 0x10000 + 1), 0x10000, "4 MiB");
    await expect(
      verifyFirmware({ data: image(0, 0, 4 * 1024 * 1024 - 0x10000), offset: 0x10000 }),
    ).resolves.toBeUndefined();
  });

  it("compares SHA-256 when one is given", async () => {
    const data = image();
    const hash = await sha256Hex(data);
    expect(await sha256Hex(new TextEncoder().encode("abc"))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    await expect(verifyFirmware({ data, offset: 0x10000, sha256: ` ${hash.toUpperCase()} ` })).resolves.toBeUndefined();
    await rejects(data, 0x10000, "ไม่ตรง", "0".repeat(64));
    await rejects(data, 0x10000, "64 ตัว", "abc");
  });

  it("clamps progress to whole 0–100 percent", () => {
    expect([[0, 10], [5, 10], [10, 10], [11, 10], [-1, 10], [1, 0], [Number.NaN, 1]].map(([w, t]) => flashPercent(w as number, t as number))).toEqual([0, 50, 100, 100, 0, 0, 0]);
  });
});

describe("flashVerifiedFirmware", () => {
  const { port } = fakePort();

  it("does not load esptool-js until a valid image is flashed", async () => {
    const source = readFileSync(new URL("./firmware.ts", import.meta.url), "utf8");
    expect(source).toContain('await import("esptool-js")');
    for (const file of ["index", "session", "support", "line-buffer", "firmware"])
      expect(readFileSync(new URL(`./${file}.ts`, import.meta.url), "utf8")).not.toMatch(/from "esptool-js"/);
    await expect(flashVerifiedFirmware({ port, data: new Uint8Array([1]), offset: 0x10000 })).rejects.toThrow();
    expect(esptool.calls).toEqual([]);
  });

  it("writes one Uint8Array at the offset, resets the board and disconnects", async () => {
    const data = image();
    const progress: number[] = [];
    esptool.writeFlash.mockImplementationOnce(async () => {
      esptool.flash?.reportProgress(0, 0, 200);
      esptool.flash?.reportProgress(0, 100, 200);
      esptool.flash?.reportProgress(0, 300, 200);
    });
    await expect(
      flashVerifiedFirmware({ port, data, offset: 0x10000, onProgress: (p) => progress.push(p) }),
    ).resolves.toEqual({ chip: "ESP32-D0WD-V3" });
    expect(esptool.options).toMatchObject({ baudrate: 115200, romBaudrate: 115200 });
    expect(esptool.flash).toMatchObject({
      fileArray: [{ data, address: 0x10000 }],
      flashMode: "keep",
      flashFreq: "keep",
      flashSize: "keep",
      eraseAll: false,
      compress: true,
    });
    expect(progress).toEqual([0, 50, 100]);
    expect(esptool.calls).toEqual(["main", "writeFlash", "after:hard_reset", "disconnect"]);
  });

  it("disconnects after a failure and reports the first error, not the disconnect error", async () => {
    esptool.main.mockRejectedValueOnce(new Error("no sync"));
    esptool.disconnect.mockRejectedValueOnce(new Error("already closed"));
    await expect(flashVerifiedFirmware({ port, data: image(), offset: 0x10000 })).rejects.toThrow("no sync");
    expect(esptool.calls).toEqual(["main", "disconnect"]);
  });

  it("refuses another chip before writing anything", async () => {
    esptool.chip = "ESP32-S3";
    await expect(flashVerifiedFirmware({ port, data: image(), offset: 0x10000 })).rejects.toThrow("ESP32-S3");
    expect(esptool.calls).toEqual(["main", "disconnect"]);
  });

  it("does not hang when the disconnect never settles", async () => {
    vi.useFakeTimers();
    try {
      esptool.disconnect.mockImplementationOnce(() => new Promise(() => {}));
      const flashing = flashVerifiedFirmware({ port, data: image(), offset: 0x10000 });
      await vi.waitFor(() => expect(esptool.calls).toContain("disconnect"));
      await vi.advanceTimersByTimeAsync(3000);
      await expect(flashing).resolves.toEqual({ chip: "ESP32-D0WD-V3" });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("session.flash", () => {
  it("checks the file before asking for a port, and shows why it failed", async () => {
    const requestPort = vi.fn(async () => fakePort().port);
    const session = createSerialSession({ requestPort });
    await session.flash({ data: new Uint8Array([1]), offset: 0x10000 });
    expect(requestPort).not.toHaveBeenCalled();
    expect(session.getSnapshot()).toMatchObject({ state: "idle", progress: null, error: expect.stringContaining("0xE9") });
    esptool.main.mockRejectedValueOnce(new Error("no sync"));
    await session.flash({ data: image(), offset: 0x10000 });
    expect(session.getSnapshot()).toMatchObject({ state: "idle", error: expect.stringMatching(/BOOT.*no sync/) });
  });

  it("writes nothing when the learner leaves during the port picker", async () => {
    let pick: (port: SerialPortLike) => void = () => {};
    const session = createSerialSession({ requestPort: () => new Promise((resolve) => (pick = resolve)) });
    const flashing = session.flash({ data: image(), offset: 0x10000 });
    await settle();
    await session.disconnect();
    pick(fakePort().port);
    await flashing;
    expect(esptool.calls).toEqual([]);
    expect(session.getSnapshot().state).toBe("idle");
  });
});
