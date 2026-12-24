import type { Page } from "@playwright/test";
import { expect, IOT_STAGE0, readRepoFile, readStore, setCode, test, UNI_C_STAGE0 } from "./fixtures.ts";

// FR-P25-GAM-001 (DR-W13-001): what the learner earned shows up on four quiet surfaces, from this browser alone.
const SOLUTION = readRepoFile(
  "content/languages/c-cpp/tracks/university-c/modules/stage-00-binary-ascii-stdio/solution.c",
);
const KEY = "c-cpp/university-c/stage-00-binary-ascii-stdio";

const mainNav = (page: Page) => page.getByRole("navigation", { name: "ปลายทางหลัก" });
const challenges = (page: Page) => page.locator('[data-slot="micro-challenges"]');
const homeCard = (page: Page, title: string) => page.locator("form fieldset:first-of-type label").filter({ hasText: title });

/** Horizontal overflow of the page and of the home cards, which the page-level number cannot see. */
const overflow = (page: Page) =>
  page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll("form fieldset:first-of-type label")].map(
      (node) => node.scrollWidth - node.clientWidth,
    ),
  );

async function openMap(page: Page) {
  await page.getByRole("button", { name: "เปิดสารบัญบทเรียน" }).click();
  const map = page.getByRole("dialog", { name: "สารบัญบทเรียน" });
  await expect(map).toBeVisible();
  return map;
}

test("Stage 0 from first step to review: badge, checklist, map, logbook and home rail follow the ledger", async ({ page }) => {
  test.slow();
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const startAt = await page.getByRole("link", { name: "เริ่มเรียน Stage 0" }).boundingBox();
  await expect(page.getByText(/^ผ่านแล้ว/)).toHaveCount(0);
  const cardsLink = mainNav(page).getByRole("link", { name: "การ์ดสะสม" });
  await expect(cardsLink).toHaveAccessibleName("การ์ดสะสม");
  const barAt = async () => [await cardsLink.boundingBox(), await mainNav(page).getByRole("link", { name: "เอกสาร" }).boundingBox()];
  const barBefore = await barAt();

  // Memory view: showing a run is not inspecting it, and ten steps are one milestone.
  await page.goto(`${UNI_C_STAGE0}?tier=2`);
  await expect(challenges(page)).not.toHaveAttribute("open");
  await expect(challenges(page).locator("summary")).toContainText("0/4");
  const workbench = page.locator("#workbench");
  await setCode(page, SOLUTION);
  await workbench.getByRole("button", { name: /^รัน/ }).click();
  await workbench.getByRole("tab", { name: "หน่วยความจำ" }).click();
  await expect(page.locator(".cm-stepLine")).toHaveCount(1);
  await expect(challenges(page).locator("summary")).toContainText("0/4");
  for (let i = 0; i < 10; i++) await workbench.getByRole("button", { name: "ถัดไป" }).click();
  await expect(challenges(page).locator("summary")).toContainText("1/4");

  // Checks: the badge arrives in the same page, and moves nothing.
  await page.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
  await expect(page.getByText("ผ่าน 4/4 กรณี · E3")).toBeVisible();
  await expect(cardsLink).toHaveAccessibleName("การ์ดสะสม ถึงรอบทบทวน 2 ใบ");
  await expect(challenges(page).locator("summary")).toContainText("2/4");
  // Passing again is not a second achievement.
  await page.getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
  await expect(page.getByRole("button", { name: "ตรวจชุดทดสอบ" })).toBeEnabled();
  await challenges(page).locator("summary").click();
  await expect(challenges(page).locator("li[data-done]")).toHaveCount(2);

  // The map and the logbook, before and after a reload.
  const kinds = async () => (await readStore<{ kind: string; lessonKey: string }>(page, "logbook")).map((e) => `${e.kind} ${e.lessonKey}`).sort();
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    const map = await openMap(page);
    await expect(map.getByText("ผ่านชุดตรวจ E3")).toHaveCount(1);
    await expect(map.getByText("ยังไม่เริ่ม")).toHaveCount(6);
    const log = map.getByRole("region", { name: "สมุดบันทึกแล็บ" }).getByRole("listitem");
    await expect(log).toHaveCount(2);
    await expect(log.first()).toContainText("ผ่านชุดตรวจครบทุกกรณี");
    await expect(log.first()).toContainText("หลักฐาน E3");
    await expect(log.first()).toContainText("Stage 0 · ภาษา C มาตรฐาน");
    expect(await map.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
    expect(await overflow(page)).toEqual([0]);
    await page.keyboard.press("Escape");
    expect(await kinds()).toEqual([`checks-passed ${KEY}`, `memory-inspected ${KEY}`]);
  }

  // Home: the track is picked for the learner, its rail filled, and the button goes on with the saved goal.
  await page.getByRole("link", { name: "JaoKob Code Lab" }).click();
  await expect(page).toHaveURL("/");
  const next = page.getByRole("link", { name: "เรียนต่อ Stage 1" });
  await expect(next).toHaveAttribute("href", "/learn/c-cpp/university-c/stage-01-types-memory-buffer?tier=2");
  await expect(homeCard(page, "ภาษา C มาตรฐาน")).toContainText("ผ่านแล้ว 1/7 ด่าน");
  await expect(page.locator("form [data-passed]")).toHaveCount(1);
  await expect(page.locator("form [data-sealed]")).toHaveCount(0);
  await expect(cardsLink).toHaveAccessibleName("การ์ดสะสม ถึงรอบทบทวน 2 ใบ");
  expect(await barAt()).toEqual(barBefore);
  // The page, then each of the three track cards.
  expect(await overflow(page)).toEqual([0, 0, 0, 0]);
  // Beside each other the cards keep their height, so the button stands where it stood on a first visit.
  const box = await next.boundingBox();
  if (test.info().project.name !== "mobile") expect(box?.y).toBe(startAt?.y);
  if (test.info().project.name === "desktop") expect((box?.y ?? 900) + (box?.height ?? 0)).toBeLessThan(900);
  // The other track is untouched, and says so.
  await homeCard(page, "ESP32").click();
  await expect(page.getByRole("link", { name: "เริ่มเรียน Stage 0" })).toHaveAttribute("href", `${IOT_STAGE0}?tier=1`);

  // Reviewing every due card takes the badge away without a reload.
  await cardsLink.click();
  const review = page.getByRole("region", { name: "ทบทวนวันนี้" });
  for (const left of ["การ์ดสะสม ถึงรอบทบทวน 1 ใบ", "การ์ดสะสม"]) {
    await review.getByRole("button", { name: "เปิดคำตอบ" }).click();
    await review.getByRole("button", { name: "จำได้แม่น" }).click();
    await expect(cardsLink).toHaveAccessibleName(left);
  }
});

test("a learner database from before Wave 13 opens with all of its progress", async ({ page }) => {
  // A page of this origin that never opens the store, so version 1 is really what the app finds.
  await page.goto("/docs");
  await page.evaluate(
    (key) =>
      new Promise<void>((resolve, reject) => {
        // Dexie multiplies its version numbers by ten.
        const open = indexedDB.open("jaokob-code-lab", 10);
        open.onerror = () => reject(open.error);
        open.onupgradeneeded = () => {
          open.result.createObjectStore("drafts", { keyPath: "key" });
          open.result.createObjectStore("lessons", { keyPath: "key" });
          open.result.createObjectStore("cards", { keyPath: "id" }).createIndex("dueAt", "dueAt");
        };
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(["drafts", "lessons", "cards"], "readwrite");
          tx.objectStore("drafts").put({ key, code: "// my old draft\n", stdin: "", updatedAt: 1 });
          tx.objectStore("lessons").put({ key, targetTier: 3, predictDone: true, parsonsDone: true, checksPassedAt: 1, defenseSealedAt: 2 });
          tx.objectStore("cards").put({ id: "CARD-TYPE-BIT-BYTE", unlockedAt: 0, box: 2, dueAt: 0 });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    KEY,
  );

  await page.goto("/");
  await homeCard(page, "ภาษา C มาตรฐาน").click();
  await expect(page.getByRole("link", { name: "เรียนต่อ Stage 1" })).toBeVisible();
  await expect(page.locator("form [data-passed][data-sealed]")).toHaveCount(1);
  await expect(mainNav(page).getByRole("link", { name: "การ์ดสะสม ถึงรอบทบทวน 1 ใบ" })).toBeVisible();

  await page.goto(UNI_C_STAGE0);
  await expect(page.locator(".cm-content")).toContainText("// my old draft");
  await expect(challenges(page).locator("summary")).toContainText("3/4");
  const map = await openMap(page);
  await expect(map.getByText("ได้ตรา Defense", { exact: true })).toHaveCount(1);
  await expect(map.getByRole("region", { name: "สมุดบันทึกแล็บ" })).toContainText("ยังไม่มีบันทึก");
});

test("a passed defense seals the stage and is logged as E2, not as board evidence", async ({ page }) => {
  // The suite runs without a model key, so the grade itself is stubbed; everything after it is real.
  await page.route("**/api/ai/defense", (route) =>
    route.fulfill({
      json: {
        available: true,
        grade: { scores: { conceptual_accuracy: 4, edge_case_awareness: 3, terminology_clarity: 2 }, total: 9, passed: true, needsProbe: false },
      },
    }),
  );
  await page.goto(UNI_C_STAGE0);
  await page.locator("#professor-defense-cta").getByRole("button", { name: "เริ่มสอบอธิบายกลับ" }).click();
  await page.getByRole("textbox", { name: "คำอธิบายของคุณ" }).fill("printf แปลง %d เป็นเลขฐานสิบ");
  await page.getByRole("button", { name: "ส่งให้ตรวจ" }).click();
  await expect(challenges(page).locator("summary")).toContainText("1/4");
  const map = await openMap(page);
  await expect(map.getByText("ได้ตรา Defense", { exact: true })).toHaveCount(1);
  await expect(map.getByRole("region", { name: "สมุดบันทึกแล็บ" }).getByRole("listitem")).toContainText("หลักฐาน E2");
});

test("stdout stays above the 900 px fold beside the folded checklist", { tag: "@desktop" }, async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  await expect(challenges(page)).not.toHaveAttribute("open");
  await page.getByRole("button", { name: /^รัน/ }).click();
  await expect(page.getByText(/โปรแกรมจบด้วย exit code/)).toBeVisible();
  const box = await page.locator("#workbench pre").first().boundingBox();
  expect((box?.y ?? 900) + Math.min(box?.height ?? 0, 64)).toBeLessThan(900);
});

test("the checklist unfolds without motion under prefers-reduced-motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(UNI_C_STAGE0);
  const list = challenges(page);
  const chevron = list.locator("summary svg");
  await expect(chevron).toHaveCSS("transition-property", "none");
  await list.locator("summary").click();
  await expect(list.getByRole("listitem")).toHaveCount(4);
  const small = await list.locator("summary").boundingBox();
  if (test.info().project.name === "mobile") expect(small?.height).toBeGreaterThanOrEqual(44);
  expect(await overflow(page)).toEqual([0]);
  /** Running transitions that move, resize or fade anything; a hover changing color is not motion. */
  const moving = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => !(animation instanceof CSSTransition && /color$|^fill$|^stroke$/.test(animation.transitionProperty)))
        .map((animation) => (animation instanceof CSSTransition ? animation.transitionProperty : animation.id)),
    );
  expect(await moving()).toEqual([]);
  await openMap(page);
  expect(await moving()).toEqual([]);
});
