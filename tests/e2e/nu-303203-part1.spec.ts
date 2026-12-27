import type { Page } from "@playwright/test";
import { expect, overflow, readRepoFile, readStore, smallTargets, test } from "./fixtures.ts";

// FR-P26-NU-001 (DR-W17-001): the lab-manual track from the home page to a passed exercise, which also
// closes the exercise-tab caveats of DR-W15B-002 and DR-W16-002.
const TRACK = "/learn/c-cpp/nu-303203";
const STAGE0 = `${TRACK}/stage-00-c-foundations-ascii`;
const STAGE1 = `${TRACK}/stage-01-lab01-stdio-atm`;
const MODULES = "content/languages/c-cpp/tracks/nu-303203/modules";
const SOLUTION = readRepoFile(`${MODULES}/stage-01-lab01-stdio-atm/exercises/lab01-3-inch-to-cm.solved.c`);
const MAIN = "โจทย์หลัก";
/** Lab01-3: the second exercise of Stage 1 that is not a worked example. */
const EXERCISE = "แบบฝึก 2";
const EXERCISE_TITLE = "การทดลองที่ 1-3 นิ้วเป็นเซนติเมตร";

const task = (page: Page, name: string) =>
  page.getByRole("tablist", { name: "แท็บงานบนโต๊ะทดลอง" }).getByRole("tab", { name, exact: true });
const panel = (page: Page, name: string) => page.getByRole("tabpanel", { name, exact: true });
const editor = (page: Page, name: string) => panel(page, name).locator(".cm-content");
const tryCode = (page: Page) => page.getByRole("button", { name: /^ลองบนโต๊ะทดลอง/ });
for (const theme of ["light", "dark"] as const) {
  test(`${theme}: from the home page to a passed lab exercise that fills the Codex`, async ({ page }) => {
    test.slow();
    const phone = test.info().project.name === "mobile";
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);

    // The third track shows its own preview and leads to its own Stage 0.
    await page.goto("/");
    await expect(page.locator('[data-view="memory"]')).toBeVisible();
    await page.locator("label").filter({ hasText: "แล็บ 303203" }).click();
    await expect(page.locator('[data-view="hybrid"]')).toBeVisible();
    await expect(page.locator('[data-view="memory"]')).toBeHidden();
    expect(await overflow(page)).toBe(0);
    if (phone) expect(await smallTargets(page)).toEqual([]);
    await page.getByRole("link", { name: "เริ่มเรียน Stage 0" }).click();
    await expect(page).toHaveURL(new RegExp(`${STAGE0}\\?tier=1$`));

    await page.goto(STAGE1);
    await expect(task(page, MAIN)).toHaveAttribute("aria-selected", "true");
    await tryCode(page).filter({ hasText: EXERCISE_TITLE }).click();
    await expect(task(page, EXERCISE)).toHaveAttribute("aria-selected", "true");
    await expect(task(page, EXERCISE)).toBeFocused();
    const bench = panel(page, EXERCISE);
    await expect(bench.getByRole("heading", { name: EXERCISE_TITLE })).toBeVisible();
    await expect(editor(page, EXERCISE)).toContainText("cm = 0;");

    // Untouched, it runs with the manual's idioms but answers wrongly.
    await bench.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
    await expect(bench.getByText(/^ผ่าน 0\/2 กรณี/)).toBeVisible();

    // Edited, then reloaded at once: the last keystroke counts, under this tab's own key.
    await editor(page, EXERCISE).click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.insertText(SOLUTION);
    await page.reload();
    await expect(editor(page, MAIN)).toContainText("TODO 1");
    await expect(editor(page, MAIN)).not.toContainText("2.54");
    await task(page, EXERCISE).click();
    await expect(editor(page, EXERCISE)).toContainText("cm = 2.54 * inch;");

    // A clean run from an exercise tab unlocks what it used, and its warnings only teach.
    expect(await readStore(page, "codex")).toEqual([]);
    await bench.getByRole("button", { name: /^รัน/ }).click();
    await expect(page.locator('[data-slot="codex-toast"]')).toContainText(/ปลดล็อกความรู้ใหม่ \d+ รายการ/);
    const messages = bench.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" });
    await expect(messages).toContainText("NU 303203 Compat");
    await expect(messages).not.toContainText("error ·");
    const unlocked = (await readStore<{ id: string }>(page, "codex")).map(({ id }) => id);
    expect(unlocked).toEqual(expect.arrayContaining(["stdlib:printf", "stdlib:scanf"]));

    await bench.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
    await expect(bench.getByText(/^ผ่าน 2\/2 กรณี/)).toBeVisible();
    // Practice earns no stage: only the lesson's own checks do.
    const rows = await readStore<{ checksPassedAt?: number }>(page, "lessons");
    expect(rows.filter((row) => row.checksPassedAt)).toEqual([]);

    expect(await overflow(page)).toBe(0);
    if (phone) expect(await smallTargets(page)).toEqual([]);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  });
}

for (const [stage, slug] of [
  "stage-00-c-foundations-ascii",
  "stage-01-lab01-stdio-atm",
  "stage-02-lab02-conditions-grade",
  "stage-03-lab03-loops-ascii-break",
  "stage-04-lab04-functions-modules",
  "stage-05-iot-mcu-ohm-pinmap",
  "stage-06-lab05-relay-serial",
  "stage-07-lab06-l298n-motor-pwm-lcd",
  "stage-08-lab07-ldr-adc-lux-lcd",
  "stage-09-lab08-thingspeak-cloud",
  "stage-10-lab09-blynk-iot",
].entries()) {
  test(`Stage ${stage}: every try button opens the exercise it names`, { tag: "@desktop" }, async ({ page }) => {
    // Full depth: the deep notes are open, and so are the tabs of the harder exercises.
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

test("the cards page filters by the lab track", async ({ page }) => {
  await page.goto("/cards");
  await page.getByRole("button", { name: "แล็บ ม.น. 303203", exact: true }).click();
  await expect(page.locator('li[id^="CARD-"]')).toHaveCount(18);
  expect(await overflow(page)).toBe(0);
});
