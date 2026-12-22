// @vitest-environment happy-dom
import type { SerialPortLike } from "@cp/circuit-sim/serial";
import { act, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WebSerialPanel } from "./WebSerialPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const esptool = vi.hoisted(() => ({ finish: () => {}, report: (_w: number, _t: number) => {} }));
// esptool-js is a dependency of @cp/circuit-sim only, so the mock names it from there.
vi.mock("../../node_modules/@cp/circuit-sim/node_modules/esptool-js/lib/index.js", () => ({
  Transport: class {
    async disconnect() {}
  },
  ESPLoader: class {
    chip = { CHIP_NAME: "ESP32" };
    async main() {
      return "ESP32-D0WD-V3";
    }
    writeFlash(options: { reportProgress: (file: number, written: number, total: number) => void }) {
      esptool.report = (written, total) => options.reportProgress(0, written, total);
      return new Promise<void>((resolve) => {
        esptool.finish = resolve;
      });
    }
    async after() {}
  },
}));

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/150.0.0.0 Safari/537.36";
function browser(userAgent: string, serial?: object, isSecureContext = true) {
  vi.stubGlobal("isSecureContext", isSecureContext);
  vi.stubGlobal("navigator", { userAgent, serial });
}
function board() {
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
  const readable = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  let open = false;
  const port: SerialPortLike = {
    get readable() {
      return open ? readable : null;
    },
    writable: null,
    async open() {
      open = true;
    },
    close: vi.fn(async () => {
      if (readable.locked) throw new Error("locked");
      open = false;
    }),
  };
  return { port, send: (text: string) => controller?.enqueue(new TextEncoder().encode(text)) };
}

let root: Root | null = null;
async function mount() {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root?.render(
      <StrictMode>
        <WebSerialPanel />
      </StrictMode>,
    ),
  );
  return host;
}
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});
const button = (host: HTMLElement, label: string) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent === label) as HTMLButtonElement;
const wait = (ms: number) => act(async () => void (await new Promise((resolve) => setTimeout(resolve, ms))));

describe("<WebSerialPanel />", () => {
  it("separates E1, E3 and E4 and says who compiles a custom sketch, before any browser check", () => {
    const html = renderToString(<WebSerialPanel />);
    for (const text of ["E1", "E3", "E4", "Arduino IDE", "arduino-cli", "Core 3.x"]) expect(html).toContain(text);
    expect(html).not.toContain("เชื่อมต่อบอร์ด");
    expect(html).not.toContain("\u2014");
  });

  it.each([
    ["Safari", "Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15", true, "Chrome หรือ Edge"],
    ["Firefox", "Mozilla/5.0 (Macintosh; rv:150.0) Gecko/20100101 Firefox/150.0", true, "Chrome หรือ Edge"],
    ["plain HTTP", CHROME, false, "HTTPS"],
  ])("on %s explains the limit and offers no dead controls", async (_, userAgent, secure, message) => {
    browser(userAgent, undefined, secure);
    const host = await mount();
    expect(host.querySelector('[role="status"]')?.textContent).toContain(message);
    expect(host.querySelectorAll("button, input, select")).toHaveLength(0);
    expect(host.textContent).toContain("arduino-cli");
  });

  it("streams the board's output, blocks flashing meanwhile, and closes the port on unmount", async () => {
    const { port, send } = board();
    browser(CHROME, { requestPort: async () => port });
    const host = await mount();
    await act(async () => button(host, "เชื่อมต่อบอร์ด").click());
    expect(host.textContent).toContain("E1 · กำลังอ่านจากบอร์ดจริง");
    send("Temp 25\r\n");
    await wait(130);
    expect(host.querySelector('[role="log"]')?.textContent).toBe("Temp 25");
    expect(button(host, "แฟลชลงบอร์ด").disabled).toBe(true);
    act(() => root?.unmount());
    root = null;
    await wait(5);
    expect(port.close).toHaveBeenCalledOnce();
  });

  it("flashes a picked .bin with progress, then points to the monitor for proof", async () => {
    browser(CHROME, { requestPort: async () => board().port });
    const host = await mount();
    const image = new Uint8Array(64);
    image[0] = 0xe9;
    const input = host.querySelector<HTMLInputElement>('input[type="file"]');
    expect(input?.accept).toBe(".bin");
    Object.defineProperty(input, "files", { value: [new File([image], "blink.ino.bin")] });
    await act(async () => input?.dispatchEvent(new Event("change", { bubbles: true })));
    await wait(5);
    expect(host.textContent).toMatch(/blink\.ino\.bin · 64 ไบต์ · SHA-256 [0-9a-f]{64}/);

    await act(async () => button(host, "แฟลชลงบอร์ด").click());
    await wait(20);
    act(() => esptool.report(50, 100));
    expect(host.querySelector("progress")?.getAttribute("value")).toBe("50");
    expect(button(host, "เชื่อมต่อบอร์ด").disabled).toBe(true);
    await act(async () => esptool.finish());
    await wait(5);
    expect(host.querySelector("progress")).toBeNull();
    expect(host.querySelector('p[role="status"]')?.textContent).toContain("ESP32-D0WD-V3 ครบแล้ว");
  });
});
