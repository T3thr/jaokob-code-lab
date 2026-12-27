import type { Locator, Page } from "@playwright/test";
import { expect, overflow, smallTargets, test, UNI_C_STAGE0 } from "./fixtures.ts";

const themeHere = () => (test.info().project.name === "mobile" ? "dark" : "light");

test.beforeEach(async ({ page }) => {
  await page.addInitScript((theme) => localStorage.setItem("theme", theme), themeHere());
});

async function expectFits(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-theme", themeHere());
  expect(await overflow(page)).toBe(0);
  if (test.info().project.name === "mobile") expect(await smallTargets(page)).toEqual([]);
}

const bench = (page: Page, name: string) => page.getByRole("tabpanel", { name, exact: true });
const run = (scope: Locator) => scope.getByRole("button", { name: /^รัน/ });

async function setScopedCode(scope: Locator, page: Page, code: string) {
  const editor = scope.locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
  await page.keyboard.press("ControlOrMeta+Home");
  await expect(editor).toContainText(code.split("\n").find((line) => line.trim()) ?? "");
}

test("Sandbox ESP32 runs Blynk + ADC2+Wi-Fi hazard and shows Network Inspector with live V0 toggle", async ({ page }) => {
  await page.goto(`${UNI_C_STAGE0}?sandbox=1`);
  const sandbox = bench(page, "ทดลองอิสระ (Sandbox)");
  await sandbox.locator("label").filter({ hasText: "ESP32 / NodeMCU" }).click();
  await setScopedCode(
    sandbox,
    page,
    `#include <WiFi.h>
#include <BlynkSimpleEsp32.h>
BLYNK_WRITE(V0) {
  int v = param.asInt();
  Blynk.virtualWrite(V1, v);
}
void setup() {
  Serial.begin(115200);
  Blynk.begin("TOKEN", "LabWiFi", "PASS");
  analogRead(4);
}
void loop() {
  Blynk.run();
}
`,
  );
  await run(sandbox).click();

  const inspector = sandbox.getByRole("region", { name: "ตัวตรวจแพ็กเก็ตเครือข่าย" });
  await expect(inspector).toBeVisible();
  await expect(inspector).toContainText("Blynk");
  await expect(sandbox.getByRole("alert")).toContainText("adc2-wifi-conflict");
  await expectFits(page);

  await inspector.getByRole("button", { name: /Blynk V0: OFF/ }).click();
  await expect(inspector.getByRole("button", { name: /Blynk V0: ON/ })).toBeVisible();
  await expect(inspector).toContainText("inbound-virtual");
  await expect(inspector).toContainText("V1");
  await expectFits(page);
});

test("Live Terminal supports fgets() with spaces and has no orphaned label htmlFor while idle", async ({ page }) => {
  await page.goto(UNI_C_STAGE0);
  const lab = bench(page, "โจทย์หลัก");
  await setScopedCode(
    lab,
    page,
    `#include <stdio.h>
int main(void) {
  char buf[32];
  printf("name: ");
  if (fgets(buf, sizeof(buf), stdin) != NULL) {
    printf("hi %s", buf);
  }
  return 0;
}
`,
  );
  await lab.locator("label").filter({ hasText: "โต้ตอบสด (Interactive)" }).click();
  const termLabel = lab.locator('[data-slot="live-terminal"] label');
  await expect(termLabel).not.toHaveAttribute("for", /.+/);

  await run(lab).click();
  const caret = lab.getByRole("textbox", { name: "พิมพ์ตอบโปรแกรม" });
  await expect(caret).toBeFocused();
  await expect(termLabel).toHaveAttribute("for", /.+/);
  await page.keyboard.type("Somchai Jaidee");
  await page.keyboard.press("Enter");
  await expect(lab.getByText("โปรแกรมจบด้วย exit code 0")).toBeVisible();
  expect(await lab.locator('[data-slot="live-screen"]').textContent()).toBe("name: Somchai Jaidee\nhi Somchai Jaidee\n");
  await expect(termLabel).not.toHaveAttribute("for", /.+/);
  await expectFits(page);
});
