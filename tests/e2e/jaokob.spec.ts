import { expect, IOT_STAGE0, openDock, setCode, test, UNI_C_STAGE0 } from "./fixtures.ts";

// FR-MAS-002 · FR-AI-002 · FR-CIR-002: dock keyboard and focus, offline SSE tutor turns, the hazard override.
const HAZARD = "void setup() {\n  pinMode(6, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(6, HIGH);\n  delay(500);\n}\n";

test("the desktop pane starts closed; Alt+J, the pill and Escape toggle it and give focus back", { tag: "@desktop" }, async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const dock = page.getByRole("complementary", { name: "เจ้ากบ" });
  const pill = page.getByRole("button", { name: "เปิดแผงเจ้ากบ (Alt+J)" });
  const run = page.getByRole("button", { name: /^รัน/ });
  await expect(run).toBeEnabled();
  await expect(pill).toBeVisible();
  await expect(dock).toBeHidden();

  await run.focus();
  await page.keyboard.press("Alt+KeyJ");
  await expect(dock).toBeVisible();
  await expect(page.getByRole("textbox", { name: "ข้อความถึงเจ้ากบ" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dock).toBeHidden();
  await expect(run).toBeFocused();
  await pill.click();
  await expect(dock).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dock).toBeHidden();
  await expect(pill).toBeFocused();
});

test("the tablet drawer is a modal dialog that traps Tab until Escape", { tag: "@tablet" }, async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const pill = page.getByRole("button", { name: "เปิดแผงเจ้ากบ (Alt+J)" });
  await pill.click();
  const drawer = page.getByRole("dialog", { name: "เจ้ากบ" });
  await expect(drawer).toHaveAttribute("aria-modal", "true");
  await expect(page.getByRole("textbox", { name: "ข้อความถึงเจ้ากบ" })).toBeFocused();

  const focusInside = () => drawer.evaluate((node) => node.contains(document.activeElement));
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press(key);
      expect(await focusInside(), `${key} #${i + 1}`).toBe(true);
    }
  }
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(pill).toBeFocused();
});

test("offline tutor streams Tier 1 → 2 → 3 over SSE on one signed learner cookie", async ({ page, context }) => {
  await page.goto(UNI_C_STAGE0);
  const learner = async () => (await context.cookies()).find((cookie) => cookie.name === "cp_learner");
  const first = await learner();
  expect(first).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });

  const dock = await openDock(page);
  const thread = dock.getByRole("list", { name: "บทสนทนากับเจ้ากบ" });
  const asks = ["ขอคำใบ้ขั้นที่ 1: แนวคิด", "ขอคำใบ้ขั้นที่ 2: ชี้จุด", "ขอคำใบ้ขั้นที่ 3: โครงย่อย"];
  for (const [i, ask] of asks.entries()) {
    const tier = i + 1;
    const responding = page.waitForResponse("**/api/ai/tutor");
    await dock.getByRole("button", { name: new RegExp(`^Tier ${tier}:`) }).click();
    const response = await responding;
    expect(response.headers()["content-type"]).toContain("text/event-stream");
    const body = await response.text();
    expect(body).toMatch(/^event: meta\n/);
    expect(body).toContain("event: delta");
    expect(body).toContain("event: done");
    // The server grants one tier per turn from its own record of this cookie, so tier 3 proves it held.
    expect(body).toContain(`"unlocked_hint_tier":${tier}`);
    expect(body).toContain('"fallback_reason":"missing-key"');

    await expect(thread.getByRole("listitem")).toHaveCount(tier * 2);
    await expect(thread.getByRole("listitem").nth(tier * 2 - 2)).toContainText(ask);
    const answer = thread.getByRole("listitem").nth(tier * 2 - 1).locator(".jk-bubble");
    await expect(answer).not.toHaveAttribute("data-pending");
    await expect(dock.getByText(`ใช้คำใบ้ไปแล้ว ${tier} จาก 3 ขั้น`)).toBeVisible();
    const live = dock.locator('[aria-live="polite"]');
    await expect(live).toHaveText((await answer.textContent()) ?? "", { useInnerText: true });
  }
  expect((await learner())?.value).toBe(first?.value);
});

test("a SPI-flash pin raises circuit-alert with a pin button that focuses the bench", async ({ page }) => {
  await page.goto(IOT_STAGE0);
  await setCode(page, HAZARD);
  await page.getByRole("button", { name: /^รัน/ }).click();
  const bench = page.getByRole("region", { name: "Virtual ESP32 Bench Tier 1" });
  await expect(bench.getByRole("alert")).toContainText("spi-flash-pin");

  // The desktop pane comes out by itself; the drawer and the sheet would cover the controls, so they wait.
  const pane = page.locator(".jk-dock");
  if (test.info().project.name === "desktop") await expect(pane).toBeVisible();
  else await expect(pane).toBeHidden();

  await page.getByRole("tab", { name: "หน่วยความจำและบิต" }).click();
  const dock = await openDock(page);
  await expect(dock).toHaveAttribute("data-state", "circuit-alert");
  await expect(dock.getByRole("alert")).toContainText("ขาที่ต้องตรวจก่อนจ่ายไฟ:");

  // The server re-checks the same sketch and answers in circuit-alert too, whatever the message says.
  const responding = page.waitForResponse("**/api/ai/tutor");
  await dock.getByRole("textbox", { name: "ข้อความถึงเจ้ากบ" }).fill("ทำไมไฟไม่ติด");
  await page.keyboard.press("Enter");
  const body = await (await responding).text();
  expect(body).toContain('"mascot_state":"circuit-alert"');
  expect(body).toContain('"referenced_pins":[6]');

  await dock.getByRole("button", { name: "ไปที่ขา GPIO 6 บนโต๊ะทดลอง" }).click();
  await expect(page.getByRole("tab", { name: "บอร์ด ESP32" })).toHaveAttribute("aria-selected", "true");
  // Only the tablet drawer is modal; it closes so its backdrop does not cover the bench.
  if (test.info().project.name === "tablet") await expect(dock).toBeHidden();
  else await expect(dock).toBeVisible();
  await expect(bench).toBeInViewport();
  expect(await bench.evaluate((node) => document.activeElement?.contains(node))).toBe(true);
});

test.describe("Professor Defense without a key", () => {
  test.use({ allowStatus: [{ url: "/api/ai/defense", status: 503 }] });

  test("answers a structured 503 and keeps the explanation", async ({ page }) => {
    await page.goto(UNI_C_STAGE0);
    expect(await page.locator("#professor-defense").count()).toBe(1);
    await page.locator("#professor-defense-cta").getByRole("button", { name: "เริ่มสอบอธิบายกลับ" }).click();
    const panel = page.getByRole("region", { name: "Professor Defense: อธิบายกลับให้เจ้ากบฟัง" });
    await expect(panel.getByRole("heading")).toBeFocused();

    const explanation = "printf แปลง %d เป็นตัวเลขฐานสิบ ส่วน \\n ทำให้ขึ้นบรรทัดใหม่";
    await panel.getByRole("textbox", { name: "คำอธิบายของคุณ" }).fill(explanation);
    const responding = page.waitForResponse("**/api/ai/defense");
    await panel.getByRole("button", { name: "ส่งให้ตรวจ" }).click();
    const response = await responding;
    expect(response.status()).toBe(503);
    expect(await response.json()).toEqual({ available: false, reason: "missing-key" });

    await expect(panel.getByRole("status")).toContainText(
      "ตอนนี้ให้คะแนนอัตโนมัติไม่ได้: เซิร์ฟเวอร์นี้ยังไม่ได้ตั้งค่าคีย์ Google AI Studio",
    );
    await expect(panel.getByRole("textbox", { name: "คำอธิบายของคุณ" })).toHaveValue(explanation);

    // A last edit, then straight off the lesson: the draft is written on the way out, not lost.
    await panel.getByRole("textbox", { name: "คำอธิบายของคุณ" }).fill(`${explanation} และ return 0`);
    await page.getByRole("navigation", { name: "ปลายทางหลัก" }).getByRole("link", { name: "การ์ดสะสม" }).click();
    await expect(page).toHaveURL("/cards");
    await page.goto(UNI_C_STAGE0);
    await page.locator("#professor-defense-cta").getByRole("button", { name: /สอบ/ }).click();
    await expect(page.getByRole("textbox", { name: "คำอธิบายของคุณ" })).toHaveValue(`${explanation} และ return 0`);
  });
});

test("tablet: starting the defense from the drawer closes it and keeps focus on the defense panel", { tag: "@tablet" }, async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  await page.getByRole("button", { name: "เปิดแผงเจ้ากบ (Alt+J)" }).click();
  const drawer = page.getByRole("dialog", { name: "เจ้ากบ" });
  await drawer.getByRole("button", { name: "เริ่มสอบอธิบายกลับ" }).click();
  await expect(drawer).toBeHidden();
  const panel = page.getByRole("region", { name: "Professor Defense: อธิบายกลับให้เจ้ากบฟัง" });
  await expect(panel.getByRole("heading")).toBeFocused();
  await page.keyboard.press("Tab");
  expect(await panel.evaluate((node) => node.contains(document.activeElement))).toBe(true);
});

test("phone: the expanded JaoKob sheet is a modal dialog that traps Tab until Escape", { tag: "@mobile" }, async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const pill = page.getByRole("button", { name: "เปิดแผงเจ้ากบ (Alt+J)" });
  await pill.click();
  const peek = page.getByRole("complementary", { name: "เจ้ากบ" });
  await expect(peek).toHaveAttribute("data-sheet", "peek");
  await peek.getByRole("button", { name: "ขยายแผง" }).click();
  const sheet = page.getByRole("dialog", { name: "เจ้ากบ" });
  await expect(sheet).toHaveAttribute("aria-modal", "true");
  await expect(sheet).toHaveAttribute("data-sheet", "full");

  const focusInside = () => sheet.evaluate((node) => node.contains(document.activeElement));
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press(key);
      expect(await focusInside(), `${key} #${i + 1}`).toBe(true);
    }
  }
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(pill).toBeFocused();
});

test("an oversized /api/ai/tutor body gets 413 with the security headers, on the live server", async ({ page, context }) => {
  await page.goto(UNI_C_STAGE0);
  expect((await context.cookies()).some((cookie) => cookie.name === "cp_learner")).toBe(true);
  const body = JSON.stringify({
    lang: "c-cpp",
    track: "university-c",
    lesson: "stage-00-binary-ascii-stdio",
    message: "ช่วยด้วย",
    activeCode: "x".repeat(70 * 1024),
  });
  const response = await page.request.post("/api/ai/tutor", { data: body, headers: { "content-type": "application/json" } });
  expect(response.status()).toBe(413);
  expect(await response.json()).toEqual({ error: "body too large" });
  expect(response.headers()).toMatchObject({
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "x-frame-options": "DENY",
  });
});

test("Alt+J does nothing while the pronunciation dialog is open, and Tab stays inside it", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const pill = page.getByRole("button", { name: "เปิดแผงเจ้ากบ (Alt+J)" });
  if (test.info().project.name === "mobile") {
    // Expanded once and closed: reopening would be the full modal sheet, which must still stay shut.
    await pill.click();
    await page.getByRole("button", { name: "ขยายแผง" }).click();
    await page.keyboard.press("Escape");
    await expect(pill).toBeFocused();
  }
  const dock = page.locator(".jk-dock");
  await expect(dock).toBeHidden();

  await page.getByRole("button", { name: "binary", exact: true }).filter({ visible: true }).first().click();
  const popover = page.getByRole("dialog", { name: /binary/ });
  await expect(popover).toBeVisible();
  const focusInside = () => popover.evaluate((node) => node.contains(document.activeElement));
  expect(await focusInside()).toBe(true);

  await page.keyboard.press("Alt+KeyJ");
  // No viewport opens a dock behind the dialog.
  await expect(dock).toBeHidden();
  expect(await focusInside()).toBe(true);
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press(key);
      expect(await focusInside(), `${key} #${i + 1}`).toBe(true);
    }
  }
});
