import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import type { Locator, Page } from "@playwright/test";
import { expect, IOT_STAGE0, IOT_STAGE2, openDock, readRepoFile, readStore, setCode, test } from "./fixtures.ts";

// FR-CIR-001/002 · FR-UI-001/002: the code-and-circuit loop, diagram.json export and /cards review.
const sketch = (module: string) => readRepoFile(`content/languages/c-cpp/tracks/iot/modules/${module}/solution.ino`);

const IOT_STAGE6 = "/learn/c-cpp/iot/stage-06-adc1-pwm-lcd-serial";

/** The whole card catalog, so a new card never breaks the /cards totals. */
const CARDS_TOTAL = readdirSync(new URL("../../content/languages/c-cpp/cards", import.meta.url)).filter((file) => file.endsWith(".yaml")).length;

const led = (page: Page, gpio: number) =>
  page.getByRole("list", { name: "อุปกรณ์บนเบรดบอร์ด" }).getByRole("listitem").filter({ hasText: `GPIO ${gpio}` });

test("Stage 0 blinks LED1, exports diagram.json and unlocks cards that /cards reviews", async ({ page }) => {
  test.slow();
  await page.goto(IOT_STAGE0);
  const bench = page.getByRole("region", { name: "Virtual ESP32 Bench Tier 1" });
  await expect(bench).toBeVisible();

  await setCode(page, sketch("stage-00-silicon-and-binary"));
  await page.getByRole("button", { name: /^รัน/ }).click();
  await expect(page.getByText(/^รันเสร็จ \d+ ขั้น$/)).toBeAttached();
  // One loop(): HIGH then LOW, so LED1 ends dark with GPIO 23 driven as an output.
  await expect(led(page, 23)).toContainText("LED1 · 220 Ω · ดับ");
  await expect(bench.getByRole("row", { name: /^23 IO23 OUTPUT LOW/ })).toBeVisible();
  await page.getByRole("tab", { name: "หน่วยความจำและบิต" }).click();
  const trace = page.getByRole("list", { name: "ลำดับคำสั่งที่ขา GPIO" });
  await expect(trace).toContainText("GPIO 23pinMode OUTPUT");
  await expect(trace.getByRole("listitem").filter({ hasText: "HIGH" })).toHaveCount(1);
  await expect(trace.getByRole("listitem").filter({ hasText: "LOW" })).toHaveCount(1);
  await page.getByRole("tab", { name: "บอร์ด ESP32" }).click();

  // 1-click export: a valid Wokwi project for the ESP32-DevKitC V4 bench.
  const downloading = page.waitForEvent("download");
  await bench.getByRole("button", { name: "ส่งออก diagram.json (Bench Tier 1)" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("diagram.json");
  const diagram = JSON.parse(await readFile(await download.path(), "utf8")) as {
    version: number;
    parts: { type: string; id: string }[];
    connections: [string, string, string, string[]][];
  };
  expect(diagram.version).toBe(1);
  expect(diagram.parts).toContainEqual(expect.objectContaining({ type: "board-esp32-devkit-c-v4", id: "esp" }));
  expect(diagram.parts.filter((part) => part.type === "wokwi-led")).toHaveLength(5);
  expect(diagram.connections).toContainEqual(["esp:23", "r1:1", "green", ["v0"]]);
  expect(diagram.connections).toContainEqual(["esp:4", "btn1:1.l", "green", ["v0"]]);
  const ids = new Set(["$serial", ...diagram.parts.map((part) => part.id)]);
  for (const [from, to] of diagram.connections) {
    expect(ids.has(from.split(":")[0] ?? "")).toBe(true);
    expect(ids.has(to.split(":")[0] ?? "")).toBe(true);
  }

  // The lesson's own circuit link downloads that exact authored file, GPIO 2 status LED included.
  const authored = page.locator(".prose").getByRole("link", { name: "tier1-led-btn.diagram.json" });
  await expect(authored).toHaveAttribute("href", "/api/circuits/c-cpp/iot/tier1-led-btn.diagram.json");
  const fetching = page.waitForEvent("download");
  await authored.click();
  const file = await fetching;
  expect(file.suggestedFilename()).toBe("tier1-led-btn.diagram.json");
  const reference = JSON.parse(await readFile(await file.path(), "utf8")) as typeof diagram;
  expect(reference.connections.some(([from]) => from === "esp:2")).toBe(true);
  expect(reference).not.toEqual(diagram);

  // Passing the checks unlocks this stage's two cards.
  await page.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
  await expect(page.getByText("ผ่าน 3/3 กรณี · E3")).toBeVisible();
  await expect
    .poll(async () => (await readStore<{ id: string }>(page, "cards")).map((c) => c.id).sort())
    .toEqual(["CARD-HW-RESISTOR-220", "CARD-TYPE-BIT-BYTE"]);

  // /cards: unlocked after a reload, spec diagram drawn, a flat flip, a Leitner rating that sticks.
  await page.getByRole("navigation", { name: "ปลายทางหลัก" }).getByRole("link", { name: "การ์ดสะสม" }).click();
  await expect(page).toHaveURL("/cards");
  await page.reload();
  const resistor = page.getByRole("article", { name: "ตัวต้านทาน 220 Ω จำกัดกระแส LED (ปลดล็อกแล้ว)" });
  await expect(resistor).toBeVisible();
  await expect(page.getByRole("article", { name: "บิตและไบต์ (ปลดล็อกแล้ว)" })).toBeVisible();
  await expect(page.getByRole("article", { name: /\(ยังล็อก\)$/ })).toHaveCount(CARDS_TOTAL - 2);
  await expect(resistor.getByRole("img")).toHaveAccessibleName(/.+/);
  expect(await resistor.locator("svg *").count()).toBeGreaterThan(5);

  const review = page.getByRole("region", { name: "ทบทวนวันนี้" });
  await expect(review).toContainText(`ถึงรอบ 2 ใบ · สะสม 2/${CARDS_TOTAL} ใบ`);
  await review.getByRole("button", { name: "เปิดคำตอบ" }).click();
  const remembered = review.getByRole("button", { name: "จำได้แม่น" });
  await expect(remembered).toBeVisible();
  const face = await remembered.evaluate((button) => {
    const style = getComputedStyle(button.closest("[aria-hidden]") as Element);
    return { duration: style.transitionDuration, transform: style.transform };
  });
  expect(face.duration).toBe("0.2s");
  expect(face.transform).not.toMatch(/matrix3d/);
  await remembered.click();
  await expect(review).toContainText(`ถึงรอบ 1 ใบ · สะสม 2/${CARDS_TOTAL} ใบ`);
  await expect
    .poll(async () => (await readStore<{ box: number }>(page, "cards")).map((c) => c.box).sort())
    .toEqual([1, 2]);

  await page.reload();
  await expect(review).toContainText(`ถึงรอบ 1 ใบ · สะสม 2/${CARDS_TOTAL} ใบ`);
  await expect(page.getByRole("article").filter({ hasText: "กล่อง 2/5 · ทบทวนอีก 3 วัน" })).toHaveCount(1);
});

test("the whole board, the E1 tab and LED1 fit above the 900 px fold", { tag: "@desktop" }, async ({ page }) => {
  await page.goto(IOT_STAGE0);
  await page.getByRole("button", { name: /^รัน/ }).click();
  // The starter's floating-input warning takes the most room above the board.
  await expect(page.getByText("floating-input")).toBeVisible();
  const fit = await page.locator("#workbench").evaluate((bench) => {
    const board = bench.querySelector('svg[width="360"]')?.parentElement;
    // The result tabs: the task tabs above them scroll by design once a lesson has exercises.
    const tabs = bench.querySelector('[role="tablist"][aria-label="แผงโต๊ะทดลอง"]');
    return { boardCut: board && board.scrollWidth - board.clientWidth, tabsCut: tabs && tabs.scrollWidth - tabs.clientWidth };
  });
  expect(fit).toEqual({ boardCut: 0, tabsCut: 0 });
  const led1 = await led(page, 23).boundingBox();
  expect((led1?.y ?? 900) + (led1?.height ?? 0)).toBeLessThan(900);
});

test("Stage 2 running light flips under the Active-Low GPIO 4 button", async ({ page }) => {
  await page.goto(IOT_STAGE2);
  await setCode(page, sketch("stage-02-operators-and-bitwise"));
  await page.getByRole("button", { name: /^รัน/ }).click();
  // Four loops of 1 << step end on 1000: only LED5 (GPIO 33) is lit.
  await expect(led(page, 33)).toContainText("LED5 · 330 Ω · ติด");
  for (const gpio of [26, 27, 25]) await expect(led(page, gpio)).toContainText("ดับ");

  // Held from reset, the pull-up reads LOW and XOR inverts every bit: 0111.
  const button = page.getByRole("button", { name: /^BTN1/ });
  await expect(button).toContainText("BTN1 ปล่อย · อ่านได้ HIGH 3.3 V");
  await expect(page.getByRole("row", { name: /^4 IO4 INPUT_PULLUP \S+ 3\.3 V/ })).toBeVisible();
  await button.focus();
  await page.keyboard.down("Space");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(button).toContainText("BTN1 กดค้าง · อ่านได้ LOW 0 V");
  await expect(led(page, 33)).toContainText("ดับ");
  for (const gpio of [26, 27, 25]) await expect(led(page, gpio)).toContainText("ติด");
  await expect(page.getByRole("row", { name: /^4 IO4 INPUT_PULLUP \S+ 0\.0 V/ })).toBeVisible();

  // Focus never left the button (a blur releases it), so this keyup is the release.
  await page.keyboard.up("Space");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(led(page, 33)).toContainText("ติด");
});

test("Stage 2 explorable shifts, inverts and masks bits, and the trace marks the running line", async ({ page }) => {
  await page.goto(IOT_STAGE2);
  const lamps = page.getByRole("region", { name: "ไฟวิ่ง 4 ดวงกับปุ่ม BTN1" });
  await expect(lamps).toHaveCount(1);
  await expect(
    page
      .locator('#mental-model-bitwise-leds ~ [data-slot="mental-model"]')
      .getByRole("region", { name: "ไฟวิ่ง 4 ดวงกับปุ่ม BTN1" }),
  ).toBeVisible();
  const status = lamps.getByRole("status");
  await expect(status).toContainText("1 << 1 = 0010");
  // The radios are visually hidden inside their labels, so the learner clicks the label.
  await lamps.getByRole("group", { name: /^step/ }).locator("label").filter({ hasText: /^3$/ }).click();
  await expect(status).toContainText("1 << 3 = 1000");
  await lamps.getByRole("button", { name: /^กด BTN1 ค้าง/ }).click();
  await expect(status).toContainText("1000 ^ 1111 = 0111");
  await expect(lamps.getByRole("img")).toHaveAccessibleName(/GPIO 25, GPIO 27, GPIO 26 .*LOW/);

  await setCode(page, sketch("stage-02-operators-and-bitwise"));
  const workbench = page.locator("#workbench");
  await workbench.getByRole("button", { name: /^รัน/ }).click();
  await workbench.getByRole("tab", { name: "หน่วยความจำและบิต" }).click();
  const marked = page.locator(".cm-stepLine");
  await expect(marked).toHaveCount(1);
  const first = await marked.textContent();
  await workbench.getByRole("button", { name: "ถัดไป" }).click();
  await expect(marked).not.toHaveText(first ?? "");
  await expect(marked).toHaveCount(1);
});

for (const [module, line] of [
  ["stage-01-types-and-memory", "sizeof(struct_message) = 44"],
  ["stage-03-control-flow-and-millis", "t=200 step=1 OFF"],
  ["stage-04-struct-tables-callbacks", "Drop index=9"],
  ["stage-06-adc1-pwm-lcd-serial", "pot=2048 V=1.65 duty=127 ldr=2048 light=50%"],
] as const) {
  test(`IoT ${module}: the reference sketch runs and passes every E3 check`, async ({ page }) => {
    await page.goto(`/learn/c-cpp/iot/${module}`);
    await setCode(page, sketch(module));
    await page.getByRole("button", { name: /^รัน/ }).click();
    await page.getByRole("tab", { name: "Serial และผลตรวจ" }).click();
    await expect(page.locator("#workbench pre")).toContainText(line);
    await page.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
    await expect(page.getByText(/^ผ่าน (\d+)\/\1 กรณี · E3$/)).toBeVisible();
  });
}

// FR-P2-CIR-003: the authored Stage 5 sketch drives the Tier 2 relay and motor on the live bench.
test("Stage 5 runs the relay and motor on Bench Tier 2, and BTN1 releases both", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/learn/c-cpp/iot/stage-05-isr-relay-motor");
  const bench = page.getByRole("region", { name: "Virtual ESP32 Bench Tier 2" });
  await expect(bench).toBeVisible();
  await setCode(page, sketch("stage-05-isr-relay-motor"));
  await page.getByRole("button", { name: /^รัน/ }).click();
  await expect(bench).toContainText("หมุนตามเข็มนาฬิกา");

  const button = page.getByRole("button", { name: /^BTN1/ });
  await button.focus();
  await page.keyboard.down("Space");
  await expect(bench).not.toContainText("หมุนตามเข็มนาฬิกา");
  await page.keyboard.up("Space");
  await expect(bench).toContainText("หมุนตามเข็มนาฬิกา");
  expect(errors).toEqual([]);
});

// FR-P25-FLOW-002: the trace tab replays the same relay, PWM and interrupt calls step by step.
test("Stage 5 flow view replays pins, PWM duty, the interrupt and Serial up to the step", async ({ page }) => {
  await page.goto("/learn/c-cpp/iot/stage-05-isr-relay-motor");
  await setCode(page, sketch("stage-05-isr-relay-motor"));
  await page.getByRole("button", { name: /^รัน/ }).click();
  await expect(page.getByText(/^รันเสร็จ \d+ ขั้น$/)).toBeAttached();
  await page.getByRole("tab", { name: "หน่วยความจำและบิต" }).click();
  const flow = page.locator('#workbench [data-slot="execution-flow"]');
  const pins = flow.getByRole("list", { name: "สถานะขาถึงขั้นนี้" });
  const log = flow.getByRole("list", { name: "คำสั่งฮาร์ดแวร์ถึงขั้นนี้" });
  await expect(flow).toContainText("ยังไม่มีคำสั่งถึงขา GPIO");
  await expect(pins).toHaveCount(0);

  const next = page.locator("#workbench").getByRole("button", { name: "ถัดไป" });
  const stepUntil = async (text: string) => {
    for (let i = 0; i < 60 && !(await log.allTextContents()).join().includes(text); i++) await next.click();
    await expect(log).toContainText(text);
  };
  await stepUntil("digitalWrite(16, HIGH)");
  await expect(log.getByRole("listitem").last()).toContainText("บรรทัดนี้");
  await expect(pins).toContainText("GPIO 16OUTPUT HIGH");
  await stepUntil("attachInterrupt(4, onPress, FALLING)");
  await expect(pins).toContainText("GPIO 4INPUT_PULLUPFALLING → onPress()");
  await stepUntil("ledcWrite(18, 128)");
  await expect(pins).toContainText("GPIO 16OUTPUT LOW");
  await expect(pins).toContainText("GPIO 18PWM 50% · duty 128 = 0b10000000");
  await expect(flow.locator('[data-slot="flow-stdout"]')).toContainText("t=0 START relay=ON");
  await expect(flow.locator('[data-slot="flow-stdout"]')).not.toContainText("t=0 CW");

  await flow.getByRole("list", { name: "ขั้นการทำงาน" }).getByRole("button").first().press("End");
  await expect(flow.locator('[data-slot="flow-stdout"]')).toContainText("t=0 CW");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

// NFR-P2-E2E-001: the sensor slider reaches the LCD text and the motor through the learner's own sketch.
test("Stage 6 POT-1 slider on GPIO 34 drives the LCD readout and the L298N speed", async ({ page }) => {
  await page.goto(IOT_STAGE6);
  await setCode(page, sketch("stage-06-adc1-pwm-lcd-serial"));
  await page.getByRole("button", { name: /^รัน/ }).click();
  const devices = page.getByRole("list", { name: "อุปกรณ์ Bench Tier 2" }).getByRole("listitem");
  const lcd = devices.filter({ hasText: "LCD 16×2 แบบ I2C" });
  const motor = devices.filter({ hasText: "L298N + มอเตอร์ DC" });
  const pot = page.getByRole("slider", { name: "ปรับ POT-1 ที่ GPIO 34" });
  await expect(lcd).toContainText("Light 50%");
  await expect(lcd).toContainText("Fan 50%");
  await expect(motor).toContainText("หมุนตามเข็มนาฬิกา · ความเร็ว 50%");

  // Home and End are the slider's own keys, so this goes through the real input events.
  await pot.press("End");
  await expect(pot).toHaveValue("4095");
  await expect(lcd).toContainText("Fan 100%");
  await expect(motor).toContainText("ความเร็ว 100%");
  await pot.press("Home");
  await expect(lcd).toContainText("Fan 0%");
  await expect(motor).toContainText("ความเร็ว 0%");
  await pot.fill("1024");
  await expect(lcd).toContainText("Fan 25%");
  await expect(motor).toContainText("ความเร็ว 25%");
  // The LDR was left alone, so its line never moved.
  await expect(lcd).toContainText("Light 50%");
});

/** Presses the dock's jump button for one pin and expects the bench tab, in view and focused. */
async function jumpToPin(page: Page, dock: Locator, gpio: number) {
  await expect(dock).toHaveAttribute("data-state", "circuit-alert");
  await dock.getByRole("button", { name: `ไปที่ขา GPIO ${gpio} บนโต๊ะทดลอง` }).click();
  await expect(page.getByRole("tab", { name: "บอร์ด ESP32" })).toHaveAttribute("aria-selected", "true");
  const bench = page.getByRole("region", { name: "Virtual ESP32 Bench Tier 2" });
  await expect(bench).toBeInViewport();
  expect(await bench.evaluate((node) => document.activeElement?.contains(node))).toBe(true);
}

test("Stage 6 driving the LDR pin raises the Tier 2 bench alert, circuit-alert and a GPIO 35 jump", async ({ page }) => {
  await page.goto(IOT_STAGE6);
  await setCode(page, "void setup() {\n  pinMode(35, OUTPUT);\n}\n\nvoid loop() {}\n");
  await page.getByRole("button", { name: /^รัน/ }).click();
  const alert = page.getByRole("region", { name: "Virtual ESP32 Bench Tier 2" }).getByRole("alert");
  await expect(alert).toContainText("อันตราย · input-only-pin");
  await expect(alert).toContainText("GPIO 35");
  await page.getByRole("tab", { name: "หน่วยความจำและบิต" }).click();
  await jumpToPin(page, await openDock(page), 35);
});

// The Tier A tracer has no WiFi.h, so this hazard is caught by the tutor's own reading of the sketch.
test("Stage 6 analogRead(26) beside Wi-Fi turns the tutor to circuit-alert with a GPIO 26 jump", async ({ page }) => {
  await page.goto(IOT_STAGE6);
  await setCode(
    page,
    '#include <WiFi.h>\n\nvoid setup() {\n  WiFi.begin("lab", "password");\n  int light = analogRead(26);\n}\n\nvoid loop() {}\n',
  );
  await page.getByRole("tab", { name: "หน่วยความจำและบิต" }).click();
  const dock = await openDock(page);
  const responding = page.waitForResponse("**/api/ai/tutor");
  await dock.getByRole("textbox", { name: "ข้อความถึงเจ้ากบ" }).fill("ทำไมอ่านค่าแสงไม่ได้");
  await page.keyboard.press("Enter");
  const body = await (await responding).text();
  expect(body).toContain('"mascot_state":"circuit-alert"');
  expect(body).toContain('"referenced_pins":[26]');
  await expect(dock).toContainText("analogRead() บน GPIO 26 (ADC2) ใช้ไม่ได้ขณะเปิด Wi-Fi");
  await jumpToPin(page, dock, 26);
});

// FR-P2-SER-001: a scripted port stands in for the USB board, on the real Web Serial API surface.
test.describe("real board tab (E1)", () => {
  /** Overrides navigator.serial and reports what the page did to the port. */
  async function mockSerial(page: Page) {
    await page.addInitScript(() => {
      const log: string[] = [];
      let stream: ReadableStream<Uint8Array> | null = null;
      const port = {
        get readable() {
          return stream;
        },
        writable: null,
        async open(options: { baudRate: number }) {
          log.push(`open:${options.baudRate}`);
          stream = new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode("Boot OK\r\nTemp 25.4\r\n"));
            },
          });
        },
        async close() {
          if (stream?.locked) throw new Error("port closed while its reader held the lock");
          stream = null;
          log.push("close");
        },
      };
      Object.defineProperty(navigator, "serial", { configurable: true, value: { requestPort: async () => port } });
      Object.defineProperty(navigator, "userAgentData", {
        configurable: true,
        value: { mobile: false, brands: [{ brand: "Chromium", version: "140" }] },
      });
      Object.assign(window, { serialLog: log });
    });
  }
  const serialLog = (page: Page) =>
    page.evaluate(() => (window as unknown as { serialLog: string[] }).serialLog);
  const openTab = async (page: Page) => {
    await page.getByRole("tab", { name: "บอร์ดจริง (E1)" }).click();
    return page.getByRole("tabpanel", { name: "บอร์ดจริง (E1)" });
  };

  test("monitors a board, frees the port, and rejects a file that is not ESP32 firmware", async ({ page }) => {
    await mockSerial(page);
    await page.goto(IOT_STAGE0);
    const panel = await openTab(page);
    for (const tier of ["E1", "E3", "E4"]) await expect(panel.getByText(tier, { exact: true })).toBeVisible();

    await panel.getByRole("button", { name: "เชื่อมต่อบอร์ด" }).click();
    await expect(panel.getByRole("log")).toContainText("Temp 25.4");
    await expect(panel.getByText("E1 · กำลังอ่านจากบอร์ดจริง")).toBeVisible();
    const file = { name: "notes.bin", mimeType: "application/octet-stream", buffer: Buffer.from("not firmware") };
    await panel.getByLabel(/^ไฟล์ .bin/).setInputFiles(file);
    await expect(panel.getByText(/SHA-256 [0-9a-f]{64}/)).toBeVisible();
    const flash = panel.getByRole("button", { name: "แฟลชลงบอร์ด" });
    await expect(flash).toBeDisabled();

    await panel.getByRole("button", { name: "ตัดการเชื่อมต่อ" }).click();
    await expect(panel.getByRole("button", { name: "เชื่อมต่อบอร์ด" })).toBeEnabled();
    expect(await serialLog(page)).toEqual(["open:115200", "close"]);
    await flash.click();
    await expect(panel.getByRole("status")).toContainText("0xE9");
    expect(await serialLog(page)).toEqual(["open:115200", "close"]);

    const small = await panel.locator("button, input, select").evaluateAll((nodes) =>
      nodes.filter((node) => node.getBoundingClientRect().height < 44).map((node) => node.outerHTML),
    );
    expect(small).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("frees the port when the learner moves to another lesson", async ({ page }) => {
    await mockSerial(page);
    await page.goto(IOT_STAGE0);
    const panel = await openTab(page);
    await panel.getByRole("button", { name: "เชื่อมต่อบอร์ด" }).click();
    await expect(panel.getByRole("log")).toContainText("Boot OK");
    // A client-side navigation keeps this document, so the log below is the same one.
    await page.getByRole("button", { name: "เปิดสารบัญบทเรียน" }).click();
    await page.getByRole("dialog", { name: "สารบัญบทเรียน" }).locator(`a[href="${IOT_STAGE2}"]`).click();
    await expect(page).toHaveURL(IOT_STAGE2);
    await expect(page.getByRole("dialog", { name: "สารบัญบทเรียน" })).toBeHidden();
    await expect.poll(() => serialLog(page)).toEqual(["open:115200", "close"]);
  });

  test("explains itself where Web Serial is missing, and loads no esptool-js", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "serial", { configurable: true, value: undefined });
    });
    const scripts: Promise<string>[] = [];
    page.on("response", (response) => {
      if (response.url().endsWith(".js")) scripts.push(response.text().catch(() => ""));
    });
    await page.goto(IOT_STAGE0);
    const panel = await openTab(page);
    await expect(panel.getByRole("status")).toContainText(/Web Serial|คอมพิวเตอร์/);
    await expect(panel.getByRole("button")).toHaveCount(0);
    await expect(panel).toContainText("arduino-cli");
    await page.waitForLoadState("networkidle");
    expect((await Promise.all(scripts)).some((code) => code.includes("Hard resetting via RTS pin"))).toBe(false);
  });
});
