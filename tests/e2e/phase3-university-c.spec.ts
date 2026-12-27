import type { Locator, Page } from "@playwright/test";
import { expect, overflow, readRepoFile, readStore, smallTargets, test } from "./fixtures.ts";

// FR-P3-C-001 (DR-W23-001): university-c Stage 7–8 capstone, multi-file persistence/reset, and CARD-DEFENSE-ZERO-DEFECT.
const STAGE7_DIR = "content/languages/c-cpp/tracks/university-c/modules/stage-07-multifile-projects-defensive-c";
const STAGE8_DIR = "content/languages/c-cpp/tracks/university-c/modules/stage-08-real-world-debug-defense";
const STAGE7_URL = "/learn/c-cpp/university-c/stage-07-multifile-projects-defensive-c?tier=3";
const STAGE8_URL = "/learn/c-cpp/university-c/stage-08-real-world-debug-defense?tier=3";

const STAGE7_SOLUTION = readRepoFile(`${STAGE7_DIR}/solution.c`);
const STAGE8_SOLUTION = readRepoFile(`${STAGE8_DIR}/solution.c`);

const STAGE7_LEDGER_C_SOLVED = `#include "ledger.h"
#include <stdio.h>
#include <string.h>

int g_tx_count = 0;

static int is_ascii_digit(char c) {
    return c >= '0' && c <= '9';
}

void strip_newline(char *buf) {
    if (buf == NULL) {
        return;
    }
    int len = (int)strlen(buf);
    while (len > 0 && (buf[len - 1] == '\\n' || buf[len - 1] == '\\r')) {
        buf[len - 1] = '\\0';
        len--;
    }
}

int parse_tx_amount(const char *text, int *out) {
    if (text == NULL || out == NULL || text[0] == '\\0') {
        return -1;
    }
    int i = 0;
    int sign = 1;
    if (text[i] == '-') {
        sign = -1;
        i++;
    } else if (text[i] == '+') {
        i++;
    }
    if (text[i] == '\\0') {
        return -1;
    }
    int acc = 0;
    while (text[i] != '\\0') {
        if (!is_ascii_digit(text[i])) {
            return -1;
        }
        int digit = text[i] - '0';
        if (acc > (MAX_AMOUNT - digit) / 10) {
            return -1;
        }
        acc = acc * 10 + digit;
        i++;
    }
    *out = sign * acc;
    return 0;
}

int safe_add_balance(int balance, int amount, int *out) {
    if (out == NULL) {
        return -1;
    }
    if (amount > 0 && balance > MAX_BALANCE - amount) {
        return -2;
    }
    if (amount < 0 && balance < -amount) {
        return -3;
    }
    *out = balance + amount;
    return 0;
}
`;

const STAGE8_AUDIT_C_SOLVED = `#include "audit.h"
#include <string.h>

void audit_strip_newline(char *buf) {
    if (buf == NULL) {
        return;
    }
    int len = (int)strlen(buf);
    while (len > 0 && (buf[len - 1] == '\\n' || buf[len - 1] == '\\r')) {
        buf[len - 1] = '\\0';
        len--;
    }
}

void audit_copy_tag(char *dst, int cap, const char *src) {
    if (dst == NULL || src == NULL || cap <= 0) {
        return;
    }
    strncpy(dst, src, (size_t)(cap - 1));
    dst[cap - 1] = '\\0';
}

int audit_safe_add(int sum, int val, int *out) {
    if (out == NULL || sum < 0 || val < 0) {
        return -1;
    }
    if (val > MAX_TOTAL - sum) {
        return -1;
    }
    *out = sum + val;
    return 0;
}
`;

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
  test(`Home shows 9 university-c stages with 0 card overflow and CTA above fold (${theme})`, async ({ page }) => {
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
    const uniC = cards.find((card) => card.text.includes("ภาษา C มาตรฐาน"));
    expect(uniC?.nodes).toBe(9);
    expect(await overflow(page)).toBe(0);
    if (test.info().project.name === "desktop") {
      const box = await page.getByRole("link", { name: "เริ่มเรียน Stage 0" }).boundingBox();
      expect((box?.y ?? 900) + (box?.height ?? 0)).toBeLessThan(900);
    }
  });
}

test("Stage 7 multi-file tabs persist edits, reset companion files, and pass all 5 E3 checks", async ({ page }) => {
  test.slow();
  await page.goto(STAGE7_URL);
  const lab = mainPanel(page);
  for (const name of ["main.c", "ledger.c", "ledger.h", "report.h"]) {
    await expect(fileTab(lab, name)).toBeVisible();
  }

  // Edit companion header, reload, and verify Dexie persisted it.
  await fileTab(lab, "ledger.h").click();
  await replaceEditor(lab, page, "#ifndef LEDGER_H\n#define LEDGER_H\n/* EDITED_PERSIST */\n#define LINE_CAP 32\n#define MAX_AMOUNT 100000\n#define MAX_BALANCE 100000\nextern int g_tx_count;\nvoid strip_newline(char *buf);\nint parse_tx_amount(const char *text, int *out);\nint safe_add_balance(int balance, int amount, int *out);\n#endif\n");
  await page.waitForTimeout(550);
  await page.reload();
  const reloadedLab = mainPanel(page);
  await fileTab(reloadedLab, "ledger.h").click();
  await expect(reloadedLab.locator(".cm-content")).toContainText("EDITED_PERSIST");

  // Reset restores companion file cleanly and enables undo.
  await reloadedLab.getByRole("button", { name: "คืนโค้ดตั้งต้น" }).click();
  await fileTab(reloadedLab, "ledger.h").click();
  await expect(reloadedLab.locator(".cm-content")).not.toContainText("EDITED_PERSIST");
  await expect(reloadedLab.getByRole("button", { name: "เอาโค้ดเดิมกลับมา" })).toBeVisible();

  // Solve main.c + ledger.c and verify 5/5 E3 checks.
  await fileTab(reloadedLab, "main.c").click();
  await replaceEditor(reloadedLab, page, STAGE7_SOLUTION);
  await fileTab(reloadedLab, "ledger.c").click();
  await replaceEditor(reloadedLab, page, STAGE7_LEDGER_C_SOLVED);
  await reloadedLab.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
  await expect(reloadedLab.getByText("ผ่าน 5/5 กรณี · E3")).toBeVisible();
  await expectFits(page);
});

test("Stage 8 TryCode switches tab, solving unlocks CARD-DEFENSE-ZERO-DEFECT, and /cards renders bespoke SVG", async ({ page }) => {
  test.slow();
  await page.goto(STAGE8_URL);

  // TryCode jumps straight to its exercise tab.
  await page.getByRole("button", { name: /^ลองบนโต๊ะทดลอง/ }).first().click();
  const exTab = page.getByRole("tablist", { name: "แท็บงานบนโต๊ะทดลอง" }).getByRole("tab", { name: "ตัวอย่าง 1", exact: true });
  await expect(exTab).toHaveAttribute("aria-selected", "true");

  // Return to main lab, apply multi-file solution, pass 5/5 checks.
  await page.getByRole("tablist", { name: "แท็บงานบนโต๊ะทดลอง" }).getByRole("tab", { name: "โจทย์หลัก", exact: true }).click();
  const lab = mainPanel(page);
  await fileTab(lab, "main.c").click();
  await replaceEditor(lab, page, STAGE8_SOLUTION);
  await fileTab(lab, "audit.c").click();
  await replaceEditor(lab, page, STAGE8_AUDIT_C_SOLVED);
  await lab.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
  await expect(lab.getByText("ผ่าน 5/5 กรณี · E3")).toBeVisible();
  await expect
    .poll(async () => (await readStore<{ id: string }>(page, "cards")).map((c) => c.id))
    .toContain("CARD-DEFENSE-ZERO-DEFECT");

  // Verify bespoke SVG on /cards and real Chromium column gaps (>= 4 px) across all 4 table rows.
  await page.getByRole("navigation", { name: "ปลายทางหลัก" }).getByRole("link", { name: "การ์ดสะสม" }).click();
  await expect(page).toHaveURL("/cards");
  const card = page.locator("#CARD-DEFENSE-ZERO-DEFECT");
  await expect(card.getByRole("article", { name: /\(ปลดล็อกแล้ว\)$/ })).toBeVisible();
  const fig = card.locator('figure[data-diagram="CARD-DEFENSE-ZERO-DEFECT"]');
  await expect(fig).toBeVisible();
  expect(await fig.locator("svg *").count()).toBeGreaterThan(5);
  const rowGaps = await fig.locator("svg").evaluate(async (svg) => {
    await document.fonts.ready;
    return [...svg.querySelectorAll("g")].map((row) => {
      const [c1, c2, c3] = [...row.querySelectorAll("text")].map((t) => ({
        text: t.textContent ?? "",
        rect: t.getBoundingClientRect(),
      }));
      return {
        row: `${c1?.text} | ${c2?.text} | ${c3?.text}`,
        gap12: Number(((c2?.rect.left ?? 0) - (c1?.rect.right ?? 0)).toFixed(2)),
        gap23: Number(((c3?.rect.left ?? 0) - (c2?.rect.right ?? 0)).toFixed(2)),
      };
    });
  });
  expect(rowGaps).toHaveLength(4);
  for (const r of rowGaps) {
    expect(r.gap12, r.row).toBeGreaterThanOrEqual(4);
    expect(r.gap23, r.row).toBeGreaterThanOrEqual(4);
  }
  console.log(`[${test.info().project.name}] CARD-DEFENSE-ZERO-DEFECT gaps:`, JSON.stringify(rowGaps));
  await expectFits(page);
});
