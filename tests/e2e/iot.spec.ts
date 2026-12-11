import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, IOT_STAGE0, IOT_STAGE2, readRepoFile, readStore, setCode, test } from "./fixtures.ts";

// FR-CIR-001/002 · FR-UI-001/002: the code-and-circuit loop, diagram.json export and /cards review.
const sketch = (module: string) => readRepoFile(`content/languages/c-cpp/tracks/iot/modules/${module}/solution.ino`);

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
  await expect(page.getByRole("article", { name: /\(ยังล็อก\)$/ })).toHaveCount(11);
  await expect(resistor.getByRole("img")).toHaveAccessibleName(/.+/);
  expect(await resistor.locator("svg *").count()).toBeGreaterThan(5);

  const review = page.getByRole("region", { name: "ทบทวนวันนี้" });
  await expect(review).toContainText("ถึงรอบ 2 ใบ · สะสม 2/13 ใบ");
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
  await expect(review).toContainText("ถึงรอบ 1 ใบ · สะสม 2/13 ใบ");
  await expect
    .poll(async () => (await readStore<{ box: number }>(page, "cards")).map((c) => c.box).sort())
    .toEqual([1, 2]);

  await page.reload();
  await expect(review).toContainText("ถึงรอบ 1 ใบ · สะสม 2/13 ใบ");
  await expect(page.getByRole("article").filter({ hasText: "กล่อง 2/5 · ทบทวนอีก 3 วัน" })).toHaveCount(1);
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

for (const [module, line] of [
  ["stage-01-types-and-memory", "sizeof(struct_message) = 44"],
  ["stage-03-control-flow-and-millis", "t=200 step=1 OFF"],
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
