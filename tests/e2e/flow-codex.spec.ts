import type { Locator, Page } from "@playwright/test";
import { expect, readRepoFile, readStore, setCode, test, UNI_C_STAGE0 } from "./fixtures.ts";

// FR-P26-FLOW-001, FR-P26-CDX-001 (DR-W16-001): the live flowchart tab and the Knowledge Codex.
const FLOW = "แผนผังการทำงาน";
const SANDBOX = "ทดลองอิสระ (Sandbox)";
const FACT = `#include <stdio.h>
int fact(int n) {
  if (n <= 1) return 1;
  return n * fact(n - 1);
}
int main(void) {
  int total = 0;
  for (int i = 0; i < 2; i++)
    total += i;
  printf("%d %d", fact(3), total);
  return 0;
}
`;

const main = (page: Page) => page.getByRole("tabpanel", { name: "โจทย์หลัก", exact: true });
const flowTab = (page: Page) => main(page).getByRole("tab", { name: FLOW });
const chart = (page: Page) => main(page).locator('[data-slot="flowchart"]');
const drawing = (page: Page, name: string) => chart(page).getByRole("img", { name: `แผนผังการทำงานของ ${name}()` });
const runButton = (page: Page) => main(page).getByRole("button", { name: /^รัน/ });
const toast = (page: Page) => page.locator('[data-slot="codex-toast"]');
const pick = (page: Page, label: string) => chart(page).locator("label").filter({ hasText: new RegExp(`^${label.replace(/[()#]/g, "\\$&")}$`) }).click();
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const isPhone = () => test.info().project.name === "mobile";

/** Everything pressable in there that a thumb would miss. */
const smallTargets = (scope: Locator) =>
  scope.locator("button, summary, label:has(input), input, a").evaluateAll((nodes) =>
    nodes.flatMap((node) => {
      const { width, height } = node.getBoundingClientRect();
      if (width <= 1 || height <= 1) return [];
      return width < 44 || height < 44 ? [`${node.getAttribute("aria-label") ?? node.textContent?.trim().slice(0, 40)} ${Math.round(width)}×${Math.round(height)}`] : [];
    }),
  );
/** Shapes and lines of the drawing, colors left out. */
const geometry = (page: Page) =>
  chart(page).locator("svg [data-kind] :is(rect, polygon)").evaluateAll((nodes) =>
    nodes.map((node) => ["points", "x", "y", "width", "height"].map((name) => node.getAttribute(name)).join()),
  );

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: the flowchart follows the typing, dims through a syntax error and never goes blank`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto(UNI_C_STAGE0);
    await setCode(page, FACT);
    await flowTab(page).click();
    await expect(drawing(page, "main")).toBeVisible();
    await pick(page, "fact()");
    await expect(drawing(page, "fact")).toContainText("if (n <= 1)");
    const before = await geometry(page);

    // Half a statement: the last good drawing stays, dimmed, with the calm label and not one error in sight.
    const editor = main(page).locator(".cm-content");
    await editor.click();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.insertText("int half(int n) { return n /");
    const typing = chart(page).getByText("กำลังพิมพ์...", { exact: true });
    await expect(typing).toBeVisible();
    await expect(drawing(page, "fact")).toBeVisible();
    expect(await geometry(page)).toEqual(before);
    await expect.poll(() => drawing(page, "fact").evaluate((svg) => Number(getComputedStyle(svg.closest(".transition-opacity") as Element).opacity))).toBeLessThan(0.7);
    await expect(page.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" })).toHaveCount(0);

    await page.keyboard.insertText(" 2; }");
    await expect(typing).toHaveCount(0);
    await pick(page, "half()");
    await expect(drawing(page, "half")).toContainText("return n / 2");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    expect(await overflow(page)).toBe(0);
  });

  test(`${theme}: each call of a function shows on the same blueprint, and a box leads to its step`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto(UNI_C_STAGE0);
    await setCode(page, FACT);
    await runButton(page).click();
    await flowTab(page).click();
    await expect(drawing(page, "main")).toContainText("วน 2 รอบ");
    await pick(page, "fact()");
    await expect(chart(page).getByText("เรียก fact() ทั้งหมด 3 ครั้ง")).toBeVisible();
    const blueprint = await geometry(page);
    const slot = (name: string) => chart(page).locator(`dd[data-slot="${name}"]`);
    const seen: string[] = [];
    for (const [call, args, returned, branch] of [["Call #1", "n = 3", "6", "0"], ["Call #2", "n = 2", "2", "0"], ["Call #3", "n = 1", "1", "1"]] as const) {
      await pick(page, call);
      await expect(slot("args")).toHaveText(args);
      await expect(slot("returned")).toHaveText(returned);
      await expect(chart(page).locator("svg [data-branch][data-taken]")).toHaveAttribute("data-branch", branch);
      expect(await geometry(page)).toEqual(blueprint);
      seen.push(args);
    }
    expect(seen).toHaveLength(3);

    await chart(page).getByRole("button", { name: /^บรรทัด 3 if/ }).click();
    await expect(chart(page).locator('[aria-current="step"]')).toHaveAccessibleName(/^บรรทัด 3 if/);
    await expect(main(page).locator(".cm-stepLine")).toContainText("if (n <= 1)");
    expect(await overflow(page)).toBe(0);
    if (isPhone()) expect(await smallTargets(chart(page))).toEqual([]);

    // The memory view stands on the same step, and a program without pointers gets no empty heap box.
    await main(page).getByRole("tab", { name: "หน่วยความจำ" }).click();
    await expect(main(page).getByText(/บรรทัด 3 · fact\(\)/).first()).toBeVisible();
    await expect(main(page).getByText("ตัวชี้ระหว่าง Stack กับ Heap")).toHaveCount(0);
  });

  test(`${theme}: a clean lesson run fills the Codex, which filters, survives a reload and opens the Sandbox`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto(UNI_C_STAGE0);
    await setCode(page, FACT.replace("int total = 0;", "int total = ;"));
    await runButton(page).click();
    await expect(page.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" })).toContainText("error ·");
    await expect(toast(page)).toHaveText("");

    await setCode(page, FACT);
    await runButton(page).click();
    await expect(toast(page)).toContainText(/ปลดล็อกความรู้ใหม่ \d+ รายการ/);
    expect(await toast(page).evaluate((node) => node.contains(document.activeElement))).toBe(false);
    if (isPhone()) expect(await smallTargets(toast(page))).toEqual([]);
    const pill = await page.getByRole("button", { name: "เปิดแผงเจ้ากบ (Alt+J)" }).boundingBox();
    const card = await toast(page).boundingBox();
    if (pill && card && isPhone()) expect(card.x + card.width).toBeLessThanOrEqual(pill.x);
    await toast(page).getByRole("button", { name: "ปิดการแจ้งเตือน" }).click();
    await expect(toast(page)).toHaveText("");
    // The same code again unlocks nothing new.
    await runButton(page).click();
    await expect.poll(async () => (await readStore<{ id: string; useCount: number }>(page, "codex")).find(({ id }) => id === "keywords:for")?.useCount).toBe(2);
    await expect(toast(page)).toHaveText("");
    const unlocked = (await readStore(page, "codex")).length;

    await page.getByRole("navigation", { name: "ปลายทางหลัก" }).getByRole("link", { name: "คลังความรู้" }).click();
    await expect(page).toHaveURL("/codex");
    await page.reload();
    const progress = page.getByText(new RegExp(`^ปลดล็อกแล้ว ${unlocked}/\\d+ รายการ$`));
    await expect(progress).toBeVisible();
    const rows = page.locator("[data-codex]");
    await page.getByRole("button", { name: "ปลดล็อกแล้ว", exact: true }).click();
    await expect(rows).toHaveCount(unlocked);
    await page.getByRole("button", { name: "คีย์เวิร์ด", exact: true }).click();
    await expect(rows.filter({ hasText: "วนตามจำนวนรอบ" })).toHaveCount(1);
    await expect(page.locator('[data-codex="stdlib:printf"]')).toHaveCount(0);
    await page.getByRole("button", { name: "ทุกหมวด" }).click();
    await page.getByRole("button", { name: "ยังไม่ปลดล็อก", exact: true }).click();
    await expect(page.locator('[data-codex="keywords:for"]')).toHaveCount(0);
    await page.getByRole("button", { name: "ทั้งหมด", exact: true }).click();
    await page.getByRole("searchbox", { name: "ค้นหา" }).fill("printf");
    const printf = page.locator('[data-codex="stdlib:printf"]');
    await printf.locator("summary").click();
    await expect(printf.locator('[data-slot="first-snippet"]')).toHaveText('printf("%d %d", fact(3), total);');
    await expect(printf.locator('[data-slot="use-count"]')).toHaveText("2 ครั้ง");
    await expect(printf.getByRole("link")).toHaveAttribute("href", UNI_C_STAGE0);
    expect(await overflow(page)).toBe(0);
    if (isPhone()) expect(await smallTargets(page.locator("main"))).toEqual([]);

    await printf.getByRole("button", { name: "ลองใน Sandbox" }).click();
    await expect(page).toHaveURL(UNI_C_STAGE0);
    await expect(page.getByRole("tab", { name: SANDBOX })).toHaveAttribute("aria-selected", "true");
    const sandbox = page.getByRole("tabpanel", { name: SANDBOX, exact: true });
    await expect(sandbox.locator(".cm-content")).toContainText('printf("%d: %.1f\\n", id, score);');
    // Trying something in the Sandbox is free: it runs, and unlocks nothing.
    await sandbox.getByRole("button", { name: /^รัน/ }).click();
    await expect(sandbox.locator("pre").first()).toContainText("101: 87.5");
    expect(await readStore(page, "codex")).toHaveLength(unlocked);
    await expect(toast(page)).toHaveText("");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  });
}

test("an ESP32 lesson has the flowchart too, one call for every loop() pass", async ({ page }) => {
  await page.goto("/learn/c-cpp/iot/stage-03-control-flow-and-millis");
  await setCode(page, readRepoFile("content/languages/c-cpp/tracks/iot/modules/stage-03-control-flow-and-millis/solution.ino"));
  await runButton(page).click();
  await expect(toast(page)).toContainText("ปลดล็อกความรู้ใหม่");
  await flowTab(page).click();
  await expect(drawing(page, "setup")).toBeVisible();
  await pick(page, "loop()");
  await expect(chart(page).getByText(/^เรียก loop\(\) ทั้งหมด \d+ ครั้ง$/)).toBeVisible();
  await expect(drawing(page, "loop")).toBeVisible();
  expect(await overflow(page)).toBe(0);
});

test("ลองใน Sandbox keeps the learner's own Sandbox code one press away", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  await setCode(page, FACT);
  await runButton(page).click();
  await expect(toast(page)).toContainText("ปลดล็อกความรู้ใหม่");
  await page.getByRole("tab", { name: SANDBOX }).click();
  const sandbox = page.getByRole("tabpanel", { name: SANDBOX, exact: true });
  await sandbox.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("// my own experiment\nint main(void) { return 0; }\n");
  await page.goto("/codex");
  const entry = page.locator('[data-codex="keywords:for"]');
  await entry.locator("summary").click();
  await entry.getByRole("button", { name: "ลองใน Sandbox" }).click();
  await expect(sandbox.locator(".cm-content")).toContainText("i <= 5");
  await sandbox.getByRole("button", { name: "เอาโค้ดเดิมกลับมา" }).click();
  await expect(sandbox.locator(".cm-content")).toContainText("// my own experiment");
});

test("the toast leaves by itself, and does not move for a learner who asked for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(UNI_C_STAGE0);
  await setCode(page, FACT);
  await runButton(page).click();
  const card = toast(page).locator("> div");
  await expect(card).toBeVisible();
  expect(await card.evaluate((node) => getComputedStyle(node).transitionProperty)).toBe("none");
  await page.mouse.move(0, 0);
  await expect(card).toHaveCount(0, { timeout: 12_000 });
});

test("the third destination leaves the app bar room: nothing in it overlaps at any width", async ({ page }) => {
  const height = page.viewportSize()?.height ?? 900;
  for (const width of new Set([page.viewportSize()?.width ?? 0, 360, 640, 1024])) {
    await page.setViewportSize({ width, height });
    await page.goto(UNI_C_STAGE0);
    const items = await page.locator("header").first().locator("a, button").evaluateAll((nodes) =>
      nodes.flatMap((node) => {
        const range = document.createRange();
        // The wordmark's text can run past its box; a link's own box is what counts for the rest.
        range.selectNodeContents(node);
        const box = node.getBoundingClientRect();
        if (box.width <= 1) return [];
        const right = node.getAttribute("href") === "/" ? Math.max(box.right, range.getBoundingClientRect().right) : box.right;
        return [{ left: box.left, right }];
      }),
    );
    expect(items.length).toBeGreaterThanOrEqual(6);
    for (const [i, item] of items.entries())
      expect(item.left, `item ${i} at ${width} px`).toBeGreaterThanOrEqual((items[i - 1]?.right ?? 0) - 0.5);
    expect(items.at(-1)?.right).toBeLessThanOrEqual(width);
  }
});

test("W4-03: with the toast up, a dialog still keeps Alt+J shut and the focus inside", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  await setCode(page, FACT);
  await runButton(page).click();
  await expect(toast(page)).toContainText("ปลดล็อกความรู้ใหม่");
  const dock = page.locator(".jk-dock");
  await expect(dock).toBeHidden();
  await page.getByRole("button", { name: "binary", exact: true }).filter({ visible: true }).first().click();
  const dialog = page.getByRole("dialog", { name: /binary/ });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Alt+KeyJ");
  await expect(dock).toBeHidden();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  }
  // The dialog's backdrop covers the toast, so its buttons are out of reach as well.
  const covered = await toast(page).locator("> div").evaluate((node) => {
    const { left, top, width, height } = node.getBoundingClientRect();
    return !node.contains(document.elementFromPoint(left + width / 2, top + height / 2));
  });
  expect(covered).toBe(true);
});
