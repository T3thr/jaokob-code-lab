import type { Page } from "@playwright/test";
import { expect, overflow, readRepoFile, readStore, setCode, smallTargets, test } from "./fixtures.ts";

// FR-P26-NU-002 (DR-W18-001): Part 2 of the lab-manual track, from the nine-stage home card to the relay,
// motor and light-meter labs on the bench. Light and dark, at 1440×900, 768×1024 and 390×844.
const TRACK = "/learn/c-cpp/nu-303203";
const MODULES = "content/languages/c-cpp/tracks/nu-303203/modules";
const STAGE6 = "stage-06-lab05-relay-serial";
const STAGE7 = "stage-07-lab06-l298n-motor-pwm-lcd";
const STAGE8 = "stage-08-lab07-ldr-adc-lux-lcd";
const solution = (slug: string) => readRepoFile(`${MODULES}/${slug}/solution.ino`);

const phone = () => test.info().project.name === "mobile";
/** The panel of the bench task on screen; the ones opened before stay mounted behind it. */
const bench = (page: Page) => page.locator("#workbench > [role=tabpanel]:not([hidden])");
const show = (page: Page, tab: string) => bench(page).getByRole("tab", { name: tab, exact: true }).click();
const device = (page: Page, name: string) =>
  bench(page).getByRole("list", { name: "อุปกรณ์ Bench Tier 2" }).getByRole("listitem").filter({ hasText: name });
const serialInput = (page: Page) => bench(page).getByRole("textbox", { name: "ข้อความที่ส่งเข้าบอร์ด" });
const monitor = (page: Page) => bench(page).getByRole("tabpanel", { name: "Serial และผลตรวจ" }).locator("pre").first();

async function fits(page: Page) {
  expect(await overflow(page)).toBe(0);
  if (phone()) expect(await smallTargets(page)).toEqual([]);
}

for (const theme of ["light", "dark"] as const) {
  test.describe(theme, () => {
    test.beforeEach(({ page }) => page.addInitScript((value) => localStorage.setItem("theme", value), theme));

    test("the eleven-stage home card fits, lines its radio up with the others and keeps the CTA in view", async ({ page }) => {
      await page.goto("/");
      const cards = page.locator("form fieldset:first-of-type label");
      await expect(cards).toHaveCount(3);
      const lab = cards.filter({ hasText: "แล็บ 303203" });
      await expect(lab).toContainText("11 ด่าน");
      const boxes = await cards.evaluateAll((nodes) =>
        nodes.map((card) => {
          const circle = card.querySelector("span[aria-hidden=true].size-4") as HTMLElement;
          return {
            overflow: card.scrollWidth - card.clientWidth,
            radioInset: Math.round(card.getBoundingClientRect().right - circle.getBoundingClientRect().right),
          };
        }),
      );
      expect(boxes.map((box) => box.overflow)).toEqual([0, 0, 0]);
      expect(new Set(boxes.map((box) => box.radioInset)).size).toBe(1);

      await lab.click();
      const cta = page.getByRole("link", { name: "เริ่มเรียน Stage 0" });
      await expect(cta).toHaveAttribute("href", `${TRACK}/stage-00-c-foundations-ascii?tier=1`);
      if (test.info().project.name === "desktop") {
        const box = await cta.boundingBox();
        expect((box?.y ?? 900) + (box?.height ?? 0)).toBeLessThan(900);
      }
      await fits(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    });

    test("Stage 6: keys typed into Serial flip the Active-Low relay, and the draft keeps them", async ({ page }) => {
      await page.goto(`${TRACK}/${STAGE6}`);
      await setCode(page, solution(STAGE6));
      await show(page, "Serial และผลตรวจ");
      // The field starts with the first check's keys.
      await expect(serialInput(page)).toHaveValue("1");
      await serialInput(page).fill("12");
      await serialInput(page).press("Enter");
      await expect(monitor(page)).toHaveText("lamp OFF\nswitch 1 -> lamp ON\nswitch 2 -> lamp OFF\n");
      await show(page, "บอร์ด ESP32");
      await expect(device(page, "รีเลย์ Opto + 1N4007")).toContainText("ไม่ทำงาน · COM ต่อกับ NC");

      await show(page, "Serial และผลตรวจ");
      await serialInput(page).fill("121");
      await serialInput(page).press("Enter");
      await expect(monitor(page)).toContainText("switch 1 -> lamp ON\nswitch 2 -> lamp OFF\nswitch 1 -> lamp ON");
      await fits(page);
      await show(page, "บอร์ด ESP32");
      await expect(device(page, "รีเลย์ Opto + 1N4007")).toContainText("ทำงาน (IN เป็น LOW) · COM ต่อกับ NO");

      // The checks bring their own keys, whatever the field says.
      await bench(page).getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
      await expect(bench(page).getByText("ผ่าน 5/5 กรณี · E3")).toBeVisible();
      await expect
        .poll(async () => (await readStore<{ id: string }>(page, "cards")).map(({ id }) => id))
        .toEqual(["CARD-HW-FLYBACK-DIODE"]);

      await page.reload();
      await show(page, "Serial และผลตรวจ");
      await expect(serialInput(page)).toHaveValue("121");
      await fits(page);
    });

    test("Stage 7: the L298N, the PWM duty and the 20×4 LCD follow the sketch and the keys", async ({ page }) => {
      await page.goto(`${TRACK}/${STAGE7}?tier=2`);
      await setCode(page, solution(STAGE7));
      await bench(page).getByRole("button", { name: /^รัน/ }).click();
      // One loop() of the lab ends at rest, with all four rows still on the glass.
      const lcd = device(page, "LCD 20×4 แบบ I2C");
      await expect(lcd).toContainText("::: Motor Status :::");
      await expect(lcd).toContainText("Direction = STOP");
      await expect(device(page, "L298N + มอเตอร์ DC")).toContainText("ความเร็ว 0%");
      await bench(page).getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
      await expect(bench(page).getByText("ผ่าน 2/2 กรณี · E3")).toBeVisible();

      // The speed-keys exercise leaves the motor turning: six presses of + stop at 100%, one - gives 80%.
      await page.getByRole("button", { name: "ลองบนโต๊ะทดลอง: ปุ่มเร่งและผ่อน" }).click();
      await bench(page).locator(".cm-content").click();
      await page.keyboard.press("ControlOrMeta+A");
      await page.keyboard.insertText(readRepoFile(`${MODULES}/${STAGE7}/exercises/speed-keys.solved.ino`));
      await show(page, "Serial และผลตรวจ");
      await expect(serialInput(page)).toHaveValue("++++++-");
      await serialInput(page).press("Enter");
      await expect(monitor(page)).toContainText("speed 100%\nspeed 100%\nspeed 80%");
      await show(page, "บอร์ด ESP32");
      await expect(device(page, "L298N + มอเตอร์ DC")).toContainText("หมุนตามเข็มนาฬิกา · ความเร็ว 80%");
      await expect(device(page, "แบบ I2C")).toContainText("Speed 80%");
      await fits(page);
    });

    test("Stage 8: the LDR slider moves the lux on the LCD and both relays", async ({ page }) => {
      await page.goto(`${TRACK}/${STAGE8}`);
      await setCode(page, solution(STAGE8));
      await bench(page).getByRole("button", { name: /^รัน/ }).click();
      const lcd = device(page, "LCD 20×4 แบบ I2C");
      const relay = device(page, "รีเลย์ Opto + 1N4007");
      const ldr = bench(page).getByRole("slider", { name: /GPIO 35$/ });
      // The lesson opens on its first check's evening light: 46.68 lux, relay 1 alone.
      await expect(ldr).toHaveValue("1200");
      await expect(lcd).toContainText("Lux = 47 R1 --");
      await expect(relay).toContainText("ทำงาน (IN เป็น LOW)");

      for (const [raw, row, energized] of [
        ["3242", "Lux = 2 -- --", false],
        ["800", "Lux = 167 -- R2", false],
        ["400", "Lux = 1486 R1 R2", true],
        ["0", "Lux = over R1 R2", true],
      ] as const) {
        await ldr.fill(raw);
        await expect(lcd).toContainText(`Raw ADC = ${raw}`);
        await expect(lcd).toContainText(row);
        await expect(relay).toContainText(energized ? "ทำงาน (IN เป็น LOW)" : "ไม่ทำงาน · COM ต่อกับ NC");
      }
      // A dead-short reading is guarded: a number, never inf.
      await show(page, "Serial และผลตรวจ");
      await expect(monitor(page)).toContainText("raw=0 V=0.00 lux=83801024.00 R1=ON R2=ON");
      await bench(page).getByRole("button", { name: "ตรวจชุดทดสอบ" }).click();
      await expect(bench(page).getByText("ผ่าน 5/5 กรณี · E3")).toBeVisible();
      await fits(page);
    });

    test("/cards shows the lab track's 18 cards, each leading into the lab track", async ({ page }) => {
      await page.goto("/cards");
      await page.getByRole("button", { name: "แล็บ ม.น. 303203", exact: true }).click();
      const cards = page.locator('li[id^="CARD-"]');
      await expect(cards).toHaveCount(18);
      const hrefs = await cards.getByRole("link", { name: /^ไปด่าน Stage \d+ →$/ }).evaluateAll((links) =>
        links.map((link) => [link.getAttribute("href") ?? "", link.textContent?.match(/\d+/)?.[0]]),
      );
      expect(hrefs).toHaveLength(18);
      for (const [href, stage] of hrefs)
        expect(href).toMatch(new RegExp(`^${TRACK}/stage-${String(stage).padStart(2, "0")}-`));
      expect(await overflow(page)).toBe(0);
      // The resistor card is Stage 0 on the IoT track and Stage 5 here.
      await page.locator("#CARD-HW-RESISTOR-220").getByRole("link").click();
      await expect(page).toHaveURL(new RegExp(`${TRACK}/stage-05-iot-mcu-ohm-pinmap$`));
      await fits(page);
    });
  });
}
