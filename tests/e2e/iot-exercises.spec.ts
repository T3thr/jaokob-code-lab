import type { Page } from "@playwright/test";
import { expect, IOT_STAGE0, openDock, overflow, readRepoFile, readStore, smallTargets, test, UNI_C_STAGE0 } from "./fixtures.ts";

// FR-P26-RET-002 (DR-W20-001): the iot track under Contract v2, and the exercise tab that must never hide.
const TRACK = "/learn/c-cpp/iot";
const MODULES = "content/languages/c-cpp/tracks/iot/modules";
const exerciseFile = (stage: string, file: string) => readRepoFile(`${MODULES}/${stage}/exercises/${file}`);
const MAIN = "โจทย์หลัก";
/** missing-dark, the fifth exercise of Stage 0 that is not a worked example. */
const EXERCISE = "แบบฝึก 5";
const EXERCISE_TITLE = "ไฟที่ดับไม่ทันเห็น";
/** real-led-range, the one exercise of Stage 0 that waits for ลงลึก. */
const DEEPER = "แบบฝึก 7";
const DEEPER_TITLE = "LED จริงไม่ได้มีค่าเดียว";

const strip = (page: Page) => page.getByRole("tablist", { name: "แท็บงานบนโต๊ะทดลอง" });
const task = (page: Page, name: string) => strip(page).getByRole("tab", { name, exact: true });
const panel = (page: Page, name: string) => page.getByRole("tabpanel", { name, exact: true });
const editor = (page: Page, name: string) => panel(page, name).locator(".cm-content");
const tryCode = (page: Page) => page.getByRole("button", { name: /^ลองบนโต๊ะทดลอง/ });
const depth = (page: Page, label: string) =>
  page.locator("article fieldset label").filter({ hasText: new RegExp(`^${label}$`) });

async function replaceCode(page: Page, name: string, code: string) {
  await editor(page, name).click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
}

/** The active task tab sits whole inside the strip that scrolls it, clear of the fade beside the Sandbox. */
async function expectActiveTabVisible(page: Page, name: string) {
  const tab = task(page, name);
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(tab).toBeFocused();
  await expect
    .poll(() =>
      tab.evaluate((node) => {
        const scroller = node.parentElement as HTMLElement;
        const view = scroller.getBoundingClientRect();
        const box = node.getBoundingClientRect();
        const fade = Number.parseFloat(getComputedStyle(scroller).paddingRight);
        return {
          // scrollLeft snaps to whole pixels, so the edge can miss by a fraction of one.
          left: box.left >= view.left - 1,
          right: box.right <= view.right - fade + 1,
          onScreen: box.top >= 0 && box.bottom <= window.innerHeight,
        };
      }),
    )
    .toEqual({ left: true, right: true, onScreen: true });
}

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: a try button opens its exercise, which keeps its own draft and passes its own checks`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto(IOT_STAGE0);
    await expect(task(page, MAIN)).toHaveAttribute("aria-selected", "true");
    await tryCode(page).filter({ hasText: EXERCISE_TITLE }).click();
    await expectActiveTabVisible(page, EXERCISE);
    const bench = panel(page, EXERCISE);
    await expect(bench.getByRole("heading", { name: EXERCISE_TITLE })).toBeVisible();

    // Untouched, one blink looks right and the second one gives it away.
    await bench.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
    await expect(bench.getByText(/^ผ่าน 1\/2 กรณี/)).toBeVisible();

    await replaceCode(page, EXERCISE, exerciseFile("stage-00-silicon-and-binary", "missing-dark.solved.ino"));
    await page.reload();
    await expect(editor(page, MAIN)).toContainText("โค้ดตั้งต้น");
    await expect(editor(page, MAIN)).not.toContainText("ช่วงดับก็ต้องรอเหมือนกัน");
    await task(page, EXERCISE).click();
    await expect(editor(page, EXERCISE)).toContainText("ช่วงดับก็ต้องรอเหมือนกัน");
    await bench.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
    await expect(bench.getByText(/^ผ่าน 2\/2 กรณี/)).toBeVisible();
    // Practice earns no stage and no card: only the lab's own checks do.
    const rows = await readStore<{ checksPassedAt?: number }>(page, "lessons");
    expect(rows.filter((row) => row.checksPassedAt)).toEqual([]);
    expect(await readStore(page, "cards")).toEqual([]);

    expect(await overflow(page)).toBe(0);
    if (test.info().project.name === "mobile") expect(await smallTargets(page)).toEqual([]);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
  });

  test(`${theme}: ลงลึก adds the deeper exercise, the deeper checks and the deeper notes`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.goto(IOT_STAGE0);
    const notes = page.locator('.prose [data-slot="deep-dive"][open]');
    await depth(page, "พื้นฐาน").click();
    await expect(task(page, EXERCISE)).toBeAttached();
    await expect(task(page, DEEPER)).toHaveCount(0);
    await expect(notes).toHaveCount(0);
    await depth(page, "ลงลึก").click();
    await expect(task(page, DEEPER)).toHaveCount(1);
    const deep = await notes.count();
    expect(deep).toBeGreaterThan(0);
    await tryCode(page).filter({ hasText: EXERCISE_TITLE }).click();
    const bench = panel(page, EXERCISE);
    await bench.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
    await expect(bench.getByText(/^ผ่าน 1\/3 กรณี/)).toBeVisible();
    await depth(page, "มืออาชีพ").click();
    expect(await notes.count()).toBeGreaterThan(deep);
    expect(await overflow(page)).toBe(0);
  });
}

for (const [stage, slug] of [
  "stage-00-silicon-and-binary",
  "stage-01-types-and-memory",
  "stage-02-operators-and-bitwise",
  "stage-03-control-flow-and-millis",
  "stage-04-struct-tables-callbacks",
  "stage-05-isr-relay-motor",
  "stage-06-adc1-pwm-lcd-serial",
  "stage-07-networked-iot-protocols",
  "stage-08-iot-debug-professor-defense",
].entries()) {
  test(`Stage ${stage}: 4 to 6 sub-lessons, a core that is never folded, and no overflow in the dark`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await page.goto(`${TRACK}/${slug}?tier=1`);
    const parts = page.locator(".prose h2").filter({ hasText: /^ตอนที่ \d/ });
    expect(await parts.count()).toBeGreaterThanOrEqual(4);
    expect(await parts.count()).toBeLessThanOrEqual(6);
    // At พื้นฐาน every note is folded, yet all seven basic exercises can be reached from the text.
    await expect(page.locator('.prose [data-slot="deep-dive"][open]')).toHaveCount(0);
    await expect(tryCode(page).filter({ visible: true })).toHaveCount(7);
    // Nothing the learner reads names the machinery behind the lesson.
    await expect(page.locator("article")).not.toContainText(/Track iot|executionProfile|CARD-[A-Z]/);
    expect(await overflow(page)).toBe(0);
    if (test.info().project.name === "mobile") expect(await smallTargets(page)).toEqual([]);
  });

  test(`Stage ${stage}: every try button opens the exercise it names, with its tab in sight`, { tag: "@desktop" }, async ({ page }) => {
    await page.goto(`${TRACK}/${slug}?tier=3`);
    await expect(page.getByRole("radio", { name: "มืออาชีพ" })).toBeChecked();
    const buttons = tryCode(page);
    await expect(buttons).toHaveCount(8);
    for (const button of await buttons.all()) {
      const title = (await button.textContent())?.replace("ลองบนโต๊ะทดลอง: ", "") ?? "";
      await button.click();
      // Not exact: a harder exercise adds its level after the title.
      await expect(page.locator("#workbench").getByRole("heading", { name: title })).toBeVisible();
      await expectActiveTabVisible(page, (await strip(page).getByRole("tab", { selected: true }).textContent()) ?? "");
    }
  });
}

// DR-W19-002: tabs 5 to 7 used to open behind the fade beside the pinned Sandbox.
for (const [track, url, tabs] of [
  ["university-c", UNI_C_STAGE0, [["แบบฝึก 6", "ถามก่อนใช้ค่า"], ["แบบฝึก 7", "อักษรย่อตัวเล็ก"]]],
  ["iot", IOT_STAGE0, [[EXERCISE, EXERCISE_TITLE], ["แบบฝึก 6", "จังหวะหัวใจ"], [DEEPER, DEEPER_TITLE]]],
] as const) {
  test(`${track} Stage 0: the later exercise tabs open whole inside the strip`, async ({ page }) => {
    await page.goto(`${url}?tier=2`);
    for (const [name, title] of tabs) {
      await tryCode(page).filter({ hasText: title }).click();
      await expectActiveTabVisible(page, name);
      // Scrolled away by hand, the same button brings it back though the tab never changed.
      await strip(page).locator("[role=presentation]").evaluate((node) => node.scrollTo({ left: 0 }));
      await tryCode(page).filter({ hasText: title }).click();
      await expectActiveTabVisible(page, name);
    }
  });
}

test("the arrow keys, Home, End and a click keep the active task tab in sight", async ({ page }) => {
  await page.goto(`${IOT_STAGE0}?tier=2`);
  await task(page, MAIN).click();
  for (const name of ["ตัวอย่าง 1", ...[1, 2, 3, 4, 5, 6, 7].map((n) => `แบบฝึก ${n}`)]) {
    await page.keyboard.press("ArrowRight");
    await expectActiveTabVisible(page, name);
  }
  await page.keyboard.press("End");
  await expect(task(page, "ทดลองอิสระ (Sandbox)")).toBeFocused();
  await page.keyboard.press("Home");
  await expectActiveTabVisible(page, MAIN);
  await task(page, "แบบฝึก 6").click();
  await expectActiveTabVisible(page, "แบบฝึก 6");
  expect(await overflow(page)).toBe(0);
});

test("Stage 5: a motor exercise turns the L298N on its own bench", async ({ page }) => {
  await page.goto(`${TRACK}/stage-05-isr-relay-motor`);
  const name = "แบบฝึก 4";
  await tryCode(page).filter({ hasText: "สั่งให้หมุนทวนเข็ม" }).click();
  await expect(task(page, name)).toHaveAttribute("aria-selected", "true");
  const bench = panel(page, name).getByRole("region", { name: "Virtual ESP32 Bench Tier 2" });
  await panel(page, name).getByRole("button", { name: /^รัน/ }).click();
  await expect(bench).toContainText("เบรก");
  await replaceCode(page, name, exerciseFile("stage-05-isr-relay-motor", "turn-left.solved.ino"));
  await panel(page, name).getByRole("button", { name: /^รัน/ }).click();
  await expect(bench).toContainText("หมุนทวนเข็มนาฬิกา · ความเร็ว 75%");
  expect(await overflow(page)).toBe(0);
});

test("every form field of a lesson, the tutor's included, has an id or a name", { tag: "@desktop" }, async ({ page }) => {
  await page.goto(IOT_STAGE0);
  const dock = await openDock(page);
  await expect(dock.getByRole("textbox", { name: "ข้อความถึงเจ้ากบ" })).toHaveAttribute("name", "tutor-message");
  // What Chrome's Issues panel reports, outside the editor's own hidden fields.
  const nameless = page.locator("body :is(input, select, textarea):not([id]):not([name])");
  expect(await nameless.evaluateAll((fields) => fields.filter((f) => !f.closest(".cm-editor")).map((f) => f.outerHTML))).toEqual([]);
});
