// Bench scenario of a code-and-circuit check, read from reserved tokens of its id. Pure TS so the
// Studio, the BFF and tools/verify share one parser (DR-W4-003).
import type { PinState } from "./lesson.ts";

type Level = Extract<PinState, "HIGH" | "LOW">;

/** The HardwareInputs a check id encodes; structurally a @cp/code-runner HardwareInputs. */
export interface BenchScenario {
  maxLoopIterations: number;
  loopTickMs?: number;
  startMillis?: number;
  pinLevels?: Record<number, Level>;
  pinEvents?: { atMs: number; pin: number; level: Level }[];
  /** 12-bit ADC1 readings, e.g. { 34: 2048 } puts POT-1 at mid-scale. */
  analogLevels?: Record<number, number>;
}

/** Bench Tier 1 BTN1 (hardware map §3.1): the only button a scenario can press. */
const BTN1_GPIO = 4;
/** Bench Tier 2 ADC1 inputs a scenario can set: POT-1 on GPIO 34, LDR on GPIO 35. */
const ADC_GPIO: ReadonlyMap<string, number> = new Map([
  ["adc34", 34],
  ["adc35", 35],
]);
const MILLIS_SPAN = 2 ** 32;

/**
 * HardwareInputs for a code-and-circuit check, read from its id (content/languages/_template/README.md §4.1):
 * loops-<n> (required), tick-<ms>, btn1-held, btn1-tap-<press>-<release>, wrap-<ms>,
 * adc34-<raw> and adc35-<raw> (0 to 4095). Throws on a malformed id.
 */
export function parseBenchScenario(checkId: string): BenchScenario {
  const tokens = checkId.split("-");
  const scenario: Partial<BenchScenario> = {};
  const number = (index: number, what: string, min: number, max: number) => {
    const text = tokens[index] ?? "";
    const value = /^\d+$/.test(text) ? Number(text) : Number.NaN;
    if (!(value >= min && value <= max)) {
      throw new Error(`"${what}" needs a whole number from ${min} to ${max}`);
    }
    return value;
  };
  const set = <K extends keyof BenchScenario>(key: K, value: BenchScenario[K]) => {
    if (key in scenario) throw new Error(`more than one "${key}" token`);
    scenario[key] = value;
  };
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i] ?? "";
    const adcGpio = ADC_GPIO.get(token);
    if (token === "loops") set("maxLoopIterations", number(++i, "loops", 1, 5000));
    else if (token === "tick") set("loopTickMs", number(++i, "tick", 1, 1000));
    else if (token === "wrap")
      set("startMillis", MILLIS_SPAN - number(++i, "wrap", 1, MILLIS_SPAN - 1));
    else if (adcGpio !== undefined) {
      if (scenario.analogLevels && adcGpio in scenario.analogLevels)
        throw new Error(`more than one "${token}" token`);
      scenario.analogLevels = {
        ...scenario.analogLevels,
        [adcGpio]: number(++i, token, 0, 4095),
      };
    } else if (token === "btn1" && tokens[i + 1] === "held") {
      set("pinLevels", { [BTN1_GPIO]: "LOW" });
      i++;
    } else if (token === "btn1" && tokens[i + 1] === "tap") {
      const press = number(i + 2, "btn1-tap press", 0, 3_600_000);
      const release = number(i + 3, "btn1-tap release", 1, 3_600_000);
      if (release <= press) throw new Error("btn1-tap must release after it presses");
      set("pinEvents", [
        { atMs: press, pin: BTN1_GPIO, level: "LOW" },
        { atMs: release, pin: BTN1_GPIO, level: "HIGH" },
      ]);
      i += 3;
    } else if (token === "btn1") throw new Error('"btn1" must be followed by "held" or "tap"');
  }
  const { maxLoopIterations } = scenario;
  if (maxLoopIterations === undefined) throw new Error('missing the required "loops-<n>" token');
  if (scenario.pinLevels && scenario.pinEvents) {
    throw new Error("btn1-held and btn1-tap cannot be combined");
  }
  return { ...scenario, maxLoopIterations };
}
