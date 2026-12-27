import type { Locator, Page } from "@playwright/test";
import { expect, overflow, readRepoFile, readStore, smallTargets, test } from "./fixtures.ts";

// FR-P3-IOT-001 (DR-W24-001): iot Stage 7–8 capstone, interactive ProtocolFrame, secrets.h persistence/reset,
// Bench Tier 3 Network Inspector, and 4 bespoke CARD-PROTO-* SVGs with real Chromium non-overlap checks.
const STAGE7_DIR = "content/languages/c-cpp/tracks/iot/modules/stage-07-networked-iot-protocols";
const STAGE8_DIR = "content/languages/c-cpp/tracks/iot/modules/stage-08-iot-debug-professor-defense";
const STAGE7_URL = "/learn/c-cpp/iot/stage-07-networked-iot-protocols?tier=3";
const STAGE8_URL = "/learn/c-cpp/iot/stage-08-iot-debug-professor-defense?tier=3";

const STAGE7_SOLUTION = readRepoFile(`${STAGE7_DIR}/solution.ino`);
const STAGE8_SOLUTION = readRepoFile(`${STAGE8_DIR}/solution.ino`);

const PROTO_CARDS = [
  "CARD-PROTO-MQTT-QOS",
  "CARD-PROTO-HTTP-IDEMPOTENT",
  "CARD-PROTO-ESPNOW-87B",
  "CARD-PROTO-TLS-8883",
] as const;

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
  test(`Home shows 9 iot stages with 0 card overflow and CTA above fold (${theme})`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const cards = await page.locator("form fieldset:first-of-type label").evaluateAll((nodes) =>
      nodes.map((node) => ({
        text: node.textContent ?? "",
        scroll: node.scrollWidth,
        client: node.clientWidth,
        nodes: node.querySelectorAll('span[aria-hidden="true"] > span.size-5.rounded-full').length,
      })),
    );
    expect(cards).toHaveLength(3);
    for (const card of cards) expect(card.scroll, card.text).toBeLessThanOrEqual(card.client);
    const iot = cards.find((card) => card.text.includes("ESP32"));
    expect(iot?.nodes).toBe(9);
    expect(await overflow(page)).toBe(0);
    if (test.info().project.name === "desktop") {
      const box = await page.getByRole("link", { name: "เริ่มเรียน Stage 0" }).boundingBox();
      expect((box?.y ?? 900) + (box?.height ?? 0)).toBeLessThan(900);
    }
  });
}

test("Stage 7 ProtocolFrame switches protocols, secrets.h persists/resets, Tier 3 Inspector renders, and 4 cards unlock", async ({ page }) => {
  test.slow();
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto(STAGE7_URL);

  // Interactive <ProtocolFrame /> switches across all 5 protocol modes.
  const explorable = page.locator('[id^="mental-model-"] ~ [data-slot="mental-model"] > section');
  await expect(explorable).toBeVisible();
  for (const [label, expected] of [
    ["MQTT TLS 8883", "8883"],
    ["MQTT Plain 1883", "1883"],
    ["HTTP REST", "Idempotent"],
    ["ESP-NOW 44 B", "87 B"],
    ["Backoff 1->8 s", "8,000 ms"],
  ] as const) {
    await explorable.locator("label").filter({ hasText: label }).click();
    await expect(explorable.locator('[role="status"]')).toContainText(expected);
  }

  // secrets.h companion tab persists edits across reload and resets cleanly.
  const lab = mainPanel(page);
  await expect(fileTab(lab, "sketch.ino")).toBeVisible();
  await expect(fileTab(lab, "secrets.h")).toBeVisible();
  await fileTab(lab, "secrets.h").click();
  await replaceEditor(
    lab,
    page,
    '#ifndef SECRETS_H\n#define SECRETS_H\n/* PERSISTED_IOT_S7 */\n#define SECRET_SSID "LabWiFi"\n#define SECRET_PASS "replace-with-local-pass"\n#define SECRET_BROKER "broker.example"\n#define SECRET_CA_CERT "PLACEHOLDER_CA_PEM"\n#define SECRET_PREFIX "nu01"\n#endif\n',
  );
  await page.waitForTimeout(550);
  await page.reload();

  const reloadedLab = mainPanel(page);
  await fileTab(reloadedLab, "secrets.h").click();
  await expect(reloadedLab.locator(".cm-content")).toContainText("PERSISTED_IOT_S7");

  await reloadedLab.getByRole("button", { name: "คืนโค้ดตั้งต้น" }).click();
  await fileTab(reloadedLab, "secrets.h").click();
  await expect(reloadedLab.locator(".cm-content")).not.toContainText("PERSISTED_IOT_S7");
  await expect(reloadedLab.getByRole("button", { name: "เอาโค้ดเดิมกลับมา" })).toBeVisible();

  // Solve sketch.ino, verify Bench Tier 3 Network Inspector renders events, pass all 4 E3 checks, unlock 4 cards.
  await fileTab(reloadedLab, "sketch.ino").click();
  await replaceEditor(reloadedLab, page, STAGE7_SOLUTION);
  await reloadedLab.getByRole("button", { name: /^รัน/ }).click();
  const inspector = reloadedLab.getByRole("region", { name: "ตัวตรวจแพ็กเก็ตเครือข่าย" });
  await expect(inspector).toBeVisible();
  await expect(inspector).toContainText("TLS 8883");
  await expect(inspector).toContainText("MQTT");

  await reloadedLab.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
  await expect(reloadedLab.getByText("ผ่าน 4/4 กรณี · E3")).toBeVisible();
  await expect
    .poll(async () => (await readStore<{ id: string }>(page, "cards")).map((c) => c.id).sort())
    .toEqual(expect.arrayContaining([...PROTO_CARDS].sort()));

  // Navigate to /cards and verify real Chromium non-overlap gaps (>= 4 px) & zero clipping for all 4 CARD-PROTO-* SVGs.
  await page.getByRole("navigation", { name: "ปลายทางหลัก" }).getByRole("link", { name: "การ์ดสะสม" }).click();
  await expect(page).toHaveURL("/cards");
  for (const cardId of PROTO_CARDS) {
    const card = page.locator(`#${cardId}`);
    await expect(card.getByRole("article", { name: /\(ปลดล็อกแล้ว\)$/ })).toBeVisible();
    const fig = card.locator(`figure[data-diagram="${cardId}"]`);
    await expect(fig).toBeVisible();
    const metrics = await fig.locator("svg").evaluate(async (svg) => {
      await document.fonts.ready;
      const svgRect = svg.getBoundingClientRect();
      const allTexts = [...svg.querySelectorAll("text")].map((t) => ({
        text: t.textContent ?? "",
        rect: t.getBoundingClientRect(),
      }));
      const rows: { pair: string; gap: number }[] = [];
      for (let i = 0; i < allTexts.length; i++) {
        for (let j = i + 1; j < allTexts.length; j++) {
          const a = allTexts[i];
          const b = allTexts[j];
          if (!a || !b) continue;
          const aMidY = (a.rect.top + a.rect.bottom) / 2;
          const bMidY = (b.rect.top + b.rect.bottom) / 2;
          if (Math.abs(aMidY - bMidY) < 6) {
            const [left, right] = a.rect.left <= b.rect.left ? [a, b] : [b, a];
            rows.push({
              pair: `${left.text} | ${right.text}`,
              gap: Number((right.rect.left - left.rect.right).toFixed(2)),
            });
          } else {
            const [top, bottom] = a.rect.top <= b.rect.top ? [a, b] : [b, a];
            const horizOverlap = Math.min(a.rect.right, b.rect.right) > Math.max(a.rect.left, b.rect.left);
            if (horizOverlap && bottom.rect.top < top.rect.bottom) {
              rows.push({
                pair: `${top.text} / ${bottom.text} (vertical)`,
                gap: Number((bottom.rect.top - top.rect.bottom).toFixed(2)),
              });
            }
          }
        }
      }
      const clipped = allTexts
        .filter(
          ({ rect }) =>
            rect.left < svgRect.left - 1 ||
            rect.right > svgRect.right + 1 ||
            rect.top < svgRect.top - 1 ||
            rect.bottom > svgRect.bottom + 1,
        )
        .map(({ text }) => text);
      return { rows, clipped };
    });
    expect(metrics.clipped, `${cardId} clipped`).toEqual([]);
    for (const r of metrics.rows) {
      expect(r.gap, `${cardId} ${r.pair}`).toBeGreaterThanOrEqual(4);
    }
    const minGap = metrics.rows.length ? Math.min(...metrics.rows.map((r) => r.gap)) : null;
    console.log(`[${test.info().project.name}] ${cardId} minGap=${minGap} px rows=${JSON.stringify(metrics.rows)}`);
  }

  expect(consoleErrors).toEqual([]);
  await expectFits(page);
});

test("Stage 8 debug flow passes all 4 E3 checks and unlocks CARD-DEFENSE-ZERO-DEFECT", async ({ page }) => {
  test.slow();
  await page.goto(STAGE8_URL);
  const lab = mainPanel(page);
  await fileTab(lab, "sketch.ino").click();
  await replaceEditor(lab, page, STAGE8_SOLUTION);
  await lab.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
  await expect(lab.getByText("ผ่าน 4/4 กรณี · E3")).toBeVisible();
  await expect
    .poll(async () => (await readStore<{ id: string }>(page, "cards")).map((c) => c.id))
    .toContain("CARD-DEFENSE-ZERO-DEFECT");
  await expectFits(page);
});
