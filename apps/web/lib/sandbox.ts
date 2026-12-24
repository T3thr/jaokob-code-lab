// The one free Sandbox every lesson shares: where it is stored, and how another page puts code in it.
import type { RunRequest } from "@cp/code-runner";
import { CODEX, type CodexItem } from "./codex";
import { learnerStore } from "./db";

/** Dexie `sandbox` ids: the code on show, and the learner's own from before the last swap. */
export const SANDBOX_NOW = "default";
export const SANDBOX_KEPT = "default~kept";
/** A lesson opened with this query parameter starts on its Sandbox tab. */
export const SANDBOX_PARAM = "sandbox";

export const SANDBOX_STARTER: Record<RunRequest["executionProfile"], string> = {
  "standard-c": `#include <stdio.h>

int main(void) {
  printf("Hello, sandbox!\\n");
  return 0;
}
`,
  "arduino-esp32": `const int LED_PIN = 23;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED on");
  delay(500);
  digitalWrite(LED_PIN, LOW);
  delay(500);
}
`,
};

/**
 * Puts a Codex starter in the Sandbox. Code the learner wrote there goes to the kept slot first, which the
 * Workbench offers back; an untouched starter is nobody's work and must not push that code out.
 */
export async function seedSandbox({ starter }: CodexItem): Promise<void> {
  const store = learnerStore();
  const now = await store.loadSandbox(SANDBOX_NOW);
  const untouched =
    !now?.code.trim() ||
    Object.values(SANDBOX_STARTER).includes(now.code) ||
    CODEX.some((item) => item.starter.code === now.code);
  if (now && !untouched) {
    const { mode, compatMode, code, stdin } = now;
    await store.saveSandbox(SANDBOX_KEPT, { mode, compatMode, code, stdin });
  }
  await store.saveSandbox(SANDBOX_NOW, { compatMode: "strict", ...starter });
}
