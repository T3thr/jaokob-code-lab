import type { Page } from "@playwright/test";
import { expect, overflow, readRepoFile, readStore, smallTargets, test, UNI_C_STAGE0 } from "./fixtures.ts";

// FR-P26-RET-001 (DR-W19-001): the university-c track under Contract v2, its sub-lessons, exercises and depths.
const TRACK = "/learn/c-cpp/university-c";
const MODULES = "content/languages/c-cpp/tracks/university-c/modules";
const SOLUTION = readRepoFile(`${MODULES}/stage-00-binary-ascii-stdio/exercises/year-converter.solved.c`);
const MAIN = "โจทย์หลัก";
/** year-converter: the fourth exercise of Stage 0 that is not a worked example. */
const EXERCISE = "แบบฝึก 4";
const EXERCISE_TITLE = "พ.ศ. เป็น ค.ศ.";
/** lowercase-initial, the one exercise of Stage 0 that waits for ลงลึก. */
const DEEPER = "แบบฝึก 7";

const task = (page: Page, name: string) =>
  page.getByRole("tablist", { name: "แท็บงานบนโต๊ะทดลอง" }).getByRole("tab", { name, exact: true });
const panel = (page: Page, name: string) => page.getByRole("tabpanel", { name, exact: true });
const editor = (page: Page, name: string) => panel(page, name).locator(".cm-content");
const tryCode = (page: Page) => page.getByRole("button", { name: /^ลองบนโต๊ะทดลอง/ });
const depth = (page: Page, label: string) =>
  page.locator("article fieldset label").filter({ hasText: new RegExp(`^${label}$`) });

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: a try button opens its exercise, which keeps its own draft and passes its own checks`, async ({ page }) => {
    const phone = test.info().project.name === "mobile";
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto(UNI_C_STAGE0);
    await expect(task(page, MAIN)).toHaveAttribute("aria-selected", "true");
    await tryCode(page).filter({ hasText: EXERCISE_TITLE }).click();
    await expect(task(page, EXERCISE)).toHaveAttribute("aria-selected", "true");
    await expect(task(page, EXERCISE)).toBeFocused();
    const bench = panel(page, EXERCISE);
    await expect(bench.getByRole("heading", { name: EXERCISE_TITLE })).toBeVisible();

    // Untouched, it fails both checks of this depth; the third belongs to ลงลึก.
    await bench.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
    await expect(bench.getByText(/^ผ่าน 0\/2 กรณี/)).toBeVisible();

    await editor(page, EXERCISE).click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.insertText(SOLUTION);
    await page.reload();
    await expect(editor(page, MAIN)).toContainText("โค้ดตั้งต้น");
    await expect(editor(page, MAIN)).not.toContainText("thaiYear");
    await task(page, EXERCISE).click();
    await expect(editor(page, EXERCISE)).toContainText("thaiYear - 543;");
    await bench.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
    await expect(bench.getByText(/^ผ่าน 2\/2 กรณี/)).toBeVisible();
    // Practice earns no stage and no card: only the lab's own checks do.
    const rows = await readStore<{ checksPassedAt?: number }>(page, "lessons");
    expect(rows.filter((row) => row.checksPassedAt)).toEqual([]);
    expect(await readStore(page, "cards")).toEqual([]);

    expect(await overflow(page)).toBe(0);
    if (phone) expect(await smallTargets(page)).toEqual([]);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  });

  test(`${theme}: ลงลึก adds the deeper exercise and the deeper checks`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto(UNI_C_STAGE0);
    await depth(page, "พื้นฐาน").click();
    await expect(task(page, EXERCISE)).toBeVisible();
    await expect(task(page, DEEPER)).toHaveCount(0);
    await depth(page, "ลงลึก").click();
    await expect(task(page, DEEPER)).toHaveCount(1);
    await tryCode(page).filter({ hasText: EXERCISE_TITLE }).click();
    const bench = panel(page, EXERCISE);
    await bench.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
    await expect(bench.getByText(/^ผ่าน 0\/3 กรณี/)).toBeVisible();
    expect(await overflow(page)).toBe(0);
  });
}

for (const [stage, slug] of [
  "stage-00-binary-ascii-stdio",
  "stage-01-types-memory-buffer",
  "stage-02-operators-branching",
  "stage-03-loops-and-modular-atm",
  "stage-04-arrays-strings-pointers",
  "stage-05-heap-recursion-files",
  "stage-06-linked-list-stack-queue",
].entries()) {
  test(`Stage ${stage}: 4 to 6 sub-lessons, a core that is never folded, and no overflow in the dark`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await page.goto(`${TRACK}/${slug}?tier=1`);
    const parts = page.locator(".prose h2").filter({ hasText: /^ตอนที่ \d/ });
    expect(await parts.count()).toBeGreaterThanOrEqual(4);
    expect(await parts.count()).toBeLessThanOrEqual(6);
    // At พื้นฐาน every note is folded, yet all seven basic exercises can be reached from the text.
    await expect(page.locator('.prose [data-slot="deep-dive"][open]')).toHaveCount(0);
    expect(await tryCode(page).filter({ visible: true }).count()).toBeGreaterThanOrEqual(7);
    expect(await overflow(page)).toBe(0);
    if (test.info().project.name === "mobile") expect(await smallTargets(page)).toEqual([]);
  });

  test(`Stage ${stage}: every try button opens the exercise it names`, { tag: "@desktop" }, async ({ page }) => {
    await page.goto(`${TRACK}/${slug}?tier=3`);
    await expect(page.getByRole("radio", { name: "มืออาชีพ" })).toBeChecked();
    const buttons = tryCode(page);
    await expect(buttons).toHaveCount(8);
    for (const button of await buttons.all()) {
      const title = (await button.textContent())?.replace("ลองบนโต๊ะทดลอง: ", "") ?? "";
      await button.click();
      // Not exact: a harder exercise adds its level after the title.
      await expect(page.locator("#workbench").getByRole("heading", { name: title })).toBeVisible();
    }
  });
}
