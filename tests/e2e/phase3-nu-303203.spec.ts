import type { Locator, Page } from "@playwright/test";
import { expect, overflow, readRepoFile, readStore, smallTargets, test } from "./fixtures.ts";

// FR-P3-NU-001 (DR-W25-001): nu-303203 Stage 9 (Lab 8 ThingSpeak Cloud) and Stage 10 (Lab 9 Blynk IoT),
// 11-stage home rail, secrets.h persistence, Bench Tier 3 Network Inspector, Blynk controls/flood alert,
// and card unlocks across Light/Dark × Desktop/Tablet/Mobile.
const TRACK = "/learn/c-cpp/nu-303203";
const STAGE9_DIR = "content/languages/c-cpp/tracks/nu-303203/modules/stage-09-lab08-thingspeak-cloud";
const STAGE10_DIR = "content/languages/c-cpp/tracks/nu-303203/modules/stage-10-lab09-blynk-iot";
const STAGE9_URL = `${TRACK}/stage-09-lab08-thingspeak-cloud?tier=3`;
const STAGE10_URL = `${TRACK}/stage-10-lab09-blynk-iot?tier=3`;

const STAGE9_SOLUTION = readRepoFile(`${STAGE9_DIR}/solution.ino`);
const STAGE10_SOLUTION = readRepoFile(`${STAGE10_DIR}/solution.ino`);

const themeHere = () => (test.info().project.name === "mobile" ? "dark" : "light");

test.beforeEach(async ({ page }) => {
  await page.addInitScript((theme) => localStorage.setItem("theme", theme), themeHere());
});

const mainPanel = (page: Page) => page.getByRole("tabpanel", { name: "โจทย์หลัก", exact: true });
const fileTab = (scope: Locator, name: string) =>
  scope.getByRole("tablist", { name: "ไฟล์ในโปรเจกต์" }).getByRole("tab", { name, exact: true });

async function replaceEditor(scope: Locator, page: Page, text: string) {
  const editor = scope.locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(text);
  await page.keyboard.press("ControlOrMeta+Home");
  await expect(editor).toContainText(text.split("\n").find((line) => line.trim()) ?? "");
}

async function expectFits(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-theme", themeHere());
  expect(await overflow(page)).toBe(0);
  if (test.info().project.name === "mobile") expect(await smallTargets(page)).toEqual([]);
}

for (const theme of ["light", "dark"] as const) {
  test(`Home 11-stage nu-303203 card fits with 0 overflow and CTA above fold (${theme})`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const cards = page.locator("form fieldset:first-of-type label");
    await expect(cards).toHaveCount(3);
    const metrics = await cards.evaluateAll((nodes) =>
      nodes.map((card) => {
        const circle = card.querySelector("span[aria-hidden=true].size-4") as HTMLElement;
        return {
          text: card.textContent ?? "",
          overflow: card.scrollWidth - card.clientWidth,
          radioInset: Math.round(card.getBoundingClientRect().right - circle.getBoundingClientRect().right),
          compactNodes: card.querySelectorAll('span[aria-hidden="true"] > span.size-5.rounded-full').length,
        };
      }),
    );
    expect(metrics.map((m) => m.overflow)).toEqual([0, 0, 0]);
    expect(new Set(metrics.map((m) => m.radioInset)).size).toBe(1);
    const nu = metrics.find((m) => m.text.includes("แล็บ 303203"));
    expect(nu?.compactNodes).toBe(11);
    expect(await overflow(page)).toBe(0);
    if (test.info().project.name === "mobile") expect(await smallTargets(page)).toEqual([]);
    if (test.info().project.name === "desktop") {
      const box = await page.getByRole("link", { name: "เริ่มเรียน Stage 0" }).boundingBox();
      expect((box?.y ?? 900) + (box?.height ?? 0)).toBeLessThan(900);
    }
  });
}

test("Stage 9 secrets.h persists/resets, ThingSpeak writeFields renders, and 2 cards unlock", async ({ page }) => {
  test.slow();
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto(STAGE9_URL);
  const lab = mainPanel(page);
  await expect(fileTab(lab, "sketch.ino")).toBeVisible();
  await expect(fileTab(lab, "secrets.h")).toBeVisible();

  await fileTab(lab, "secrets.h").click();
  await replaceEditor(
    lab,
    page,
    '#ifndef SECRETS_H\n#define SECRETS_H\n/* PERSISTED_NU_S9 */\n#define SECRET_SSID "MySSID"\n#define SECRET_PASS "MyPassword"\n#define SECRET_CH_ID 2170639\n#define SECRET_WRITE_APIKEY "REPLACE_WITH_WRITE_API_KEY"\n#endif\n',
  );
  await page.waitForTimeout(550);
  await page.reload();

  const reloaded = mainPanel(page);
  await fileTab(reloaded, "secrets.h").click();
  await expect(reloaded.locator(".cm-content")).toContainText("PERSISTED_NU_S9");

  await reloaded.getByRole("button", { name: "คืนโค้ดตั้งต้น" }).click();
  await fileTab(reloaded, "secrets.h").click();
  await expect(reloaded.locator(".cm-content")).not.toContainText("PERSISTED_NU_S9");

  await fileTab(reloaded, "sketch.ino").click();
  await replaceEditor(reloaded, page, STAGE9_SOLUTION);
  await reloaded.getByRole("button", { name: /^รัน/ }).click();
  const inspector = reloaded.getByRole("region", { name: "ตัวตรวจแพ็กเก็ตเครือข่าย" });
  await expect(inspector).toBeVisible();
  await expect(inspector).toContainText("ThingSpeak");
  await expect(inspector).toContainText("writeFields");
  await expect(inspector).not.toContainText("thingspeak-rate-limit");
  await expect(inspector.getByRole("group", { name: "แผงจำลองคำสั่ง Blynk" })).toHaveCount(0);

  await reloaded.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
  await expect(reloaded.getByText("ผ่าน 4/4 กรณี · E3")).toBeVisible();
  await expect
    .poll(async () => (await readStore<{ id: string }>(page, "cards")).map((c) => c.id).sort())
    .toEqual(expect.arrayContaining(["CARD-PROTO-HTTP-IDEMPOTENT", "CARD-PROTO-TLS-8883"]));

  expect(consoleErrors).toEqual([]);
  await expectFits(page);
});

test("Stage 10 starter warns Blynk flood, controls render, solution clears flood and unlocks 2 cards", async ({ page }) => {
  test.slow();
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto(STAGE10_URL);
  const lab = mainPanel(page);
  await lab.getByRole("button", { name: /^รัน/ }).click();
  const inspector = lab.getByRole("region", { name: "ตัวตรวจแพ็กเก็ตเครือข่าย" });
  await expect(inspector).toBeVisible();
  await expect(inspector).toContainText("blynk-flood-rate-limit");

  // Interactive Bench Tier 3 Blynk controls render cleanly.
  const blynkControls = inspector.getByRole("group", { name: "แผงจำลองคำสั่ง Blynk" });
  await expect(blynkControls.getByRole("button", { name: /^Blynk V0:/ })).toBeVisible();
  await expect(blynkControls.getByRole("button", { name: /^Blynk V3:/ })).toBeVisible();
  await expect(blynkControls.getByRole("button", { name: /^Pin 2 \(Active-LOW\):/ })).toBeVisible();
  await expect(blynkControls.getByRole("slider", { name: "ปรับ Blynk Analog Pin 4" })).toBeVisible();

  await fileTab(lab, "sketch.ino").click();
  await replaceEditor(lab, page, STAGE10_SOLUTION);
  await lab.getByRole("button", { name: /^รัน/ }).click();
  await expect(inspector).toContainText("Blynk");
  await expect(inspector).not.toContainText("blynk-flood-rate-limit");

  await lab.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
  await expect(lab.getByText("ผ่าน 4/4 กรณี · E3")).toBeVisible();
  await expect
    .poll(async () => (await readStore<{ id: string }>(page, "cards")).map((c) => c.id).sort())
    .toEqual(expect.arrayContaining(["CARD-DEFENSE-ZERO-DEFECT", "CARD-FLOW-MILLIS-GUARD"]));

  expect(consoleErrors).toEqual([]);
  await expectFits(page);
});
