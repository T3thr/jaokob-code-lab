import type { Locator, Page } from "@playwright/test";
import { expect, overflow, readRepoFile, readStore, setCode, smallTargets, test, UNI_C_STAGE0 } from "./fixtures.ts";

// DR-W21-001: scanf() and getch() wait at a live caret for real keystrokes, as in Code::Blocks.
const STAGE1 = "/learn/c-cpp/nu-303203/stage-01-lab01-stdio-atm";
const ATM = readRepoFile("content/languages/c-cpp/tracks/nu-303203/modules/stage-01-lab01-stdio-atm/solution.c");
const BATCH_INPUT = "ข้อมูลที่ป้อนให้โปรแกรมทาง stdin";

const bench = (page: Page, name = "โจทย์หลัก") => page.getByRole("tabpanel", { name, exact: true });
const screen = (scope: Locator) => scope.locator('[data-slot="live-screen"]');
const status = (scope: Locator) => scope.locator('[data-slot="live-terminal"]').getByRole("status");
const caret = (scope: Locator) => scope.getByRole("textbox", { name: "พิมพ์ตอบโปรแกรม" });
const run = (scope: Locator) => scope.getByRole("button", { name: /^รัน/ });
const goLive = (scope: Locator) => scope.locator("label").filter({ hasText: "โต้ตอบสด (Interactive)" }).click();

/** The phone reads this suite in the dark theme, the other two in the light one. */
const themeHere = () => (test.info().project.name === "mobile" ? "dark" : "light");
test.beforeEach(async ({ page }) => {
  await page.addInitScript((theme) => localStorage.setItem("theme", theme), themeHere());
});

async function expectFits(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-theme", themeHere());
  expect(await overflow(page)).toBe(0);
  if (test.info().project.name === "mobile") expect(await smallTargets(page)).toEqual([]);
}

/** WCAG contrast of an element's text on the terminal's own background. */
const contrast = (text: Locator) =>
  text.evaluate((node) => {
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
    const luminance = (color: string) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = [...context.getImageData(0, 0, 1, 1).data].map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const box = node.closest("label") as HTMLElement;
    const [a, b] = [getComputedStyle(node).color, getComputedStyle(box).backgroundColor].map(luminance).sort((x, y) => y - x) as [number, number];
    return (a + 0.05) / (b + 0.05);
  });

test("the ATM asks, waits for 2765 and Enter, then breaks the money down on the same screen", async ({ page }) => {
  await page.goto(STAGE1);
  await setCode(page, ATM);
  const lab = bench(page);
  await expect(lab.getByRole("textbox", { name: BATCH_INPUT })).toBeVisible();
  await goLive(lab);
  await expect(lab.getByRole("textbox", { name: BATCH_INPUT })).toBeHidden();
  await run(lab).click();

  await expect(screen(lab)).toHaveText("Input : ");
  await expect(status(lab)).toContainText("หยุดรอข้อมูล");
  await expect(caret(lab)).toBeFocused();
  for (const seen of [caret(lab), status(lab), lab.getByRole("button", { name: "หยุดโปรแกรม" }), lab.getByRole("button", { name: "ส่ง EOF" })])
    await expect(seen).toBeInViewport({ ratio: 1 });
  // The caret sits on the prompt's own line, right after it.
  const line = await screen(lab).boundingBox();
  const field = await caret(lab).boundingBox();
  expect(field?.x).toBeGreaterThanOrEqual((line?.x ?? 0) + (line?.width ?? 0) - 1);
  expect(Math.abs((field?.y ?? 0) + (field?.height ?? 0) / 2 - (line?.y ?? 0) - (line?.height ?? 0) / 2)).toBeLessThan(8);
  await expectFits(page);

  // Longer than the 2 s guard: thinking time never counts as running time.
  await page.waitForTimeout(2_300);
  await expect(status(lab)).toContainText("หยุดรอข้อมูล");
  expect(await readStore(page, "codex")).toEqual([]);
  await page.keyboard.type("2765");
  await expect(caret(lab)).toHaveValue("2765");
  await page.keyboard.press("Enter");

  await expect(lab.getByText("โปรแกรมจบด้วย exit code 0")).toBeVisible();
  expect(await screen(lab).textContent()).toBe("Input : 2765\nB1000 = 2\nB500 = 1\nB100 = 2\nLeft = 65\n");
  await expect(caret(lab)).toHaveCount(0);
  await expect.poll(async () => (await readStore<{ id: string }>(page, "codex")).map(({ id }) => id)).toContain("stdlib:scanf");
  expect(await contrast(screen(lab))).toBeGreaterThanOrEqual(4.5);
  expect(await contrast(screen(lab).locator("span"))).toBeGreaterThanOrEqual(4.5);
  await expectFits(page);

  // The pre-filled box comes back with its text, and still runs in one go.
  await lab.locator("label").filter({ hasText: "ป้อนล่วงหน้า (Batch)" }).click();
  await expect(lab.getByRole("textbox", { name: BATCH_INPUT })).toHaveValue("2765\n");
  await run(lab).click();
  await expect(lab.locator("pre").first()).toHaveText("Input : B1000 = 2\nB500 = 1\nB100 = 2\nLeft = 65\n");
});

test("Lab 1-1 waits at getch() for one key, with no Enter and no echo", async ({ page }) => {
  await page.goto(STAGE1);
  await page.getByRole("tablist", { name: "แท็บงานบนโต๊ะทดลอง" }).getByRole("tab", { name: "ตัวอย่าง 1", exact: true }).click();
  const lab = bench(page, "ตัวอย่าง 1");
  await expect(lab.locator(".cm-content")).toContainText("getch();");
  await goLive(lab);
  await run(lab).click();

  await expect(screen(lab)).toHaveText("Computer Programming and IoT");
  await expect(status(lab)).toContainText("ไม่ต้องกด Enter");
  await expect(caret(lab)).toBeFocused();
  await expect(lab.getByText(/โปรแกรมจบด้วย exit code/)).toHaveCount(0);
  await expectFits(page);

  await page.keyboard.press("x");
  await expect(lab.getByText("โปรแกรมจบด้วย exit code 0")).toBeVisible();
  expect(await screen(lab).textContent()).toBe("Computer Programming and IoT");
  await expect(caret(lab)).toHaveCount(0);
  await expect(lab.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" })).not.toContainText("error ·");
  await expectFits(page);
});

test("Stop and EOF end a wait cleanly and leave no worker behind", async ({ page }) => {
  await page.goto(STAGE1);
  await setCode(page, ATM);
  const lab = bench(page);
  await goLive(lab);

  await run(lab).click();
  await expect(caret(lab)).toBeFocused();
  await expect.poll(() => page.workers().length).toBe(0);
  await lab.getByRole("button", { name: "หยุดโปรแกรม" }).click();
  await expect(status(lab)).toContainText("หยุดโปรแกรมแล้ว");
  await expect(caret(lab)).toHaveCount(0);
  expect(await screen(lab).textContent()).toBe("Input : ");
  await expect(run(lab)).toBeEnabled();

  await run(lab).click();
  await expect(caret(lab)).toBeFocused();
  await page.keyboard.press("Control+c");
  await expect(status(lab)).toContainText("หยุดโปรแกรมแล้ว");

  await run(lab).click();
  await expect(caret(lab)).toBeFocused();
  await lab.getByRole("button", { name: "ส่ง EOF" }).click();
  await expect(screen(lab)).toContainText("Input error: please type a whole number");
  await expect(lab.getByText("โปรแกรมจบด้วย exit code 1")).toBeVisible();
  await expect.poll(() => page.workers().length).toBe(0);
  await expect(run(lab)).toBeEnabled();
});

test("an endless loop after an answer is stopped, and the screen keeps its output", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  await setCode(page, '#include <stdio.h>\nint main(void) {\n  int n = 0;\n  printf("n? ");\n  scanf("%d", &n);\n  while (n) {}\n  return 0;\n}\n');
  const lab = bench(page);
  await goLive(lab);
  await run(lab).click();
  await expect(caret(lab)).toBeFocused();
  await page.keyboard.type("1");
  await page.keyboard.press("Enter");
  await expect(lab.getByRole("list", { name: "ข้อความจากตัวแปลภาษา" })).toContainText("possible infinite loop");
  expect(await screen(lab).textContent()).toBe("n? 1\n");
  await expect(run(lab)).toBeEnabled();
  await expect.poll(() => page.workers().length).toBe(0);
});

test("the waiting field is no keyboard trap, and Alt+J still reaches the tutor", { tag: "@desktop" }, async ({ page }) => {
  await page.goto(STAGE1);
  const lab = bench(page);
  await setCode(page, '#include <stdio.h>\n#include <conio.h>\nint main(void) {\n  printf("%d", getch());\n  return 0;\n}\n');
  await goLive(lab);
  await run(lab).click();
  await expect(caret(lab)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(lab.getByRole("button", { name: "ส่ง EOF" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(caret(lab)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(caret(lab)).not.toBeFocused();
  await caret(lab).focus();
  // Alt+J belongs to the dock, so getch() does not see it; closing the dock gives the caret back.
  await page.keyboard.press("Alt+j");
  await expect(page.locator(".jk-dock")).toBeVisible();
  await expect(status(lab)).toContainText("ไม่ต้องกด Enter");
  await page.keyboard.press("Escape");
  await expect(caret(lab)).toBeFocused();
  // With the caret here, Escape is a key like any other: getch() returns 27.
  await page.keyboard.press("Escape");
  await expect(screen(lab)).toHaveText("27");
});
