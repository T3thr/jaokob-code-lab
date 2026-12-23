import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, test as base } from "@playwright/test";

/** The browser's own line for an expected non-2xx fetch, e.g. the structured 503 from /api/ai/defense. */
const EXPECTED_STATUS = /^Failed to load resource: the server responded with a status of (\d{3})/;

/**
 * Every test fails on any console.error or uncaught page error (hydration warnings included). A test
 * that provokes a known status code lists it in `allowStatus`; only that endpoint's network line is let
 * through, never an app error.
 */
export const test = base.extend<{ allowStatus: { url: string; status: number }[]; consoleGuard: undefined }>({
  allowStatus: [[], { option: true }],
  consoleGuard: [
    async ({ page, allowStatus }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const status = Number(EXPECTED_STATUS.exec(message.text())?.[1]);
        const url = message.location().url;
        if (allowStatus.some((a) => a.status === status && url.endsWith(a.url))) return;
        errors.push(`console.error: ${message.text()} (${url})`);
      });
      await use(undefined);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const readRepoFile = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

export const UNI_C_STAGE0 = "/learn/c-cpp/university-c/stage-00-binary-ascii-stdio";
export const IOT_STAGE0 = "/learn/c-cpp/iot/stage-00-silicon-and-binary";
export const IOT_STAGE2 = "/learn/c-cpp/iot/stage-02-operators-and-bitwise";

/** Replaces the whole CodeMirror document as one insert, so auto-indent and bracket closing stay out. */
export async function setCode(page: Page, code: string) {
  const editor = page.locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText(code);
  // CodeMirror drops far-off lines of a tall document from the DOM, so show the first line before reading it.
  await page.keyboard.press("ControlOrMeta+Home");
  await expect(editor).toContainText(code.split("\n").find((line) => line.trim()) ?? "");
}

/** Waits until the debounced Dexie write has landed, then reads one store of the learner database. */
export function readStore<T>(page: Page, store: "drafts" | "lessons" | "cards"): Promise<T[]> {
  return page.evaluate(
    (name) =>
      new Promise<T[]>((resolve, reject) => {
        const open = indexedDB.open("jaokob-code-lab");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const all = db.transaction(name, "readonly").objectStore(name).getAll();
          all.onsuccess = () => {
            resolve(all.result as T[]);
            db.close();
          };
          all.onerror = () => reject(all.error);
        };
      }),
    store,
  );
}

/** The JaoKob dock: open on the desktop pane, behind the pill on tablet and phone. */
export async function openDock(page: Page): Promise<Locator> {
  const dock = page.locator(".jk-dock");
  const pill = page.getByRole("button", { name: "เปิดแผงเจ้ากบ (Alt+J)" });
  if (await pill.isVisible()) await pill.click();
  await expect(dock).toBeVisible();
  return dock;
}
