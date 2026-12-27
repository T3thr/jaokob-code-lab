import type { CircuitDiagram } from "@cp/curriculum-schema";
import { exportBenchDiagram } from "./export/wokwi-exporter.ts";
import {
  BENCH_TIER1,
  type CircuitPinSnapshot,
  createEsp32Hal,
  type Esp32Hal,
  type HalHardwareEvent,
  type HalPinCommand,
  type Tier2State,
} from "./hal/esp32-hal.ts";
import { type LedBranch, solveCircuit } from "./solver/dc-nodal-solver.ts";
import {
  analyzeRelayHysteresis,
  type CircuitAlert,
  checkSensorSanity,
  type RelayHysteresisReport,
  type SensorSanityReport,
} from "./solver/safety-guards.ts";

export interface BenchSafetyChecks {
  hysteresis?: boolean;
  sensorSanity?: boolean;
  relayGpio?: number;
  sensorPins?: readonly number[];
}

export interface BenchState {
  snapshot: CircuitPinSnapshot;
  branches: LedBranch[];
  alerts: CircuitAlert[];
  /** Present once a Tier 2 bench, hardware events or ADC levels are in play. */
  tier2?: Tier2State;
  /** Present only when options.safetyChecks.hysteresis is enabled. */
  hysteresis?: RelayHysteresisReport;
  /** Present only when options.safetyChecks.sensorSanity is enabled. */
  sensorSanity?: SensorSanityReport;
}

export interface BenchOptions {
  buttonPressed?: boolean;
  startMillis?: number;
  elapsedMs?: number;
  /** Default 1. Tier 2 and up wire the Tier 2 devices into the default diagram. */
  tier?: 1 | 2 | 3;
  /** RunResult.hardwareEvents from @cp/code-runner. */
  hardwareEvents?: readonly HalHardwareEvent[];
  /** 12-bit ADC readings per GPIO, e.g. { 34: 2048 }. */
  analogLevels?: Readonly<Record<number, number>>;
  /** The circuit to check instead of the default bench wiring. */
  diagram?: CircuitDiagram;
  /** Opt-in Wave 26 safety analyzers; omitted keeps alerts 100% unchanged for existing lessons. */
  safetyChecks?: BenchSafetyChecks;
}

/**
 * Replays both time-ordered logs as one, so pinMode(18, OUTPUT) → ledcAttach(18, ...) ends as PWM and
 * the reverse ends as plain GPIO. A command wins a tie, which only entries of the same step can reach.
 */
function replay(
  hal: Esp32Hal,
  commands: readonly HalPinCommand[],
  events: readonly HalHardwareEvent[],
): CircuitAlert[] {
  const alerts: CircuitAlert[] = [];
  let next = 0;
  for (const command of commands) {
    for (let event = events[next]; event; event = events[++next]) {
      const lead = (command.atMs ?? 0) - (event.atMs ?? 0);
      if (!(lead > 0 || (lead === 0 && (command.step ?? 0) > (event.step ?? 0)))) break;
      alerts.push(...hal.applyEvents([event]));
    }
    alerts.push(...hal.applyCommands([command]));
  }
  alerts.push(...hal.applyEvents(events.slice(next)));
  return alerts;
}

/**
 * One frame of the Virtual ESP32 Bench: replays a sketch's pin commands and hardware events on the HAL,
 * applies the GPIO 4 button, solves the circuit and returns what the UI and JaoKob read.
 */
export function simulateBench(
  commands: readonly HalPinCommand[],
  options: BenchOptions = {},
): BenchState {
  const { tier = 1, hardwareEvents = [], analogLevels = {} } = options;
  const lcd = options.diagram?.parts.find((p) => /^wokwi-lcd(?:1602|2004)$/.test(p.type));
  const hal = createEsp32Hal({
    startMillis: options.startMillis,
    tier,
    analogLevels,
    lcdSize: lcd && (lcd.type === "wokwi-lcd2004" ? "20x4" : "16x2"),
  });
  const halAlerts = replay(hal, commands, hardwareEvents);
  // The runner's clock usually ends after its last pin command (e.g. a final delay(1000)).
  const lastAt = [...commands, ...hardwareEvents].reduce(
    (latest, entry) => Math.max(latest, entry.atMs ?? 0),
    0,
  );
  if (options.elapsedMs !== undefined && options.elapsedMs > lastAt)
    hal.advance(options.elapsedMs - lastAt);
  hal.setButton(BENCH_TIER1.button.gpio, options.buttonPressed ?? false);
  const pressed = new Set(options.buttonPressed ? [BENCH_TIER1.button.id] : []);
  const { branches, alerts: circuitAlerts } = solveCircuit(
    options.diagram ?? exportBenchDiagram({ tier: tier > 1 ? 2 : 1 }),
    hal.pins(),
    pressed,
  );
  const extraAlerts: CircuitAlert[] = [];
  let hysteresis: RelayHysteresisReport | undefined;
  let sensorSanity: SensorSanityReport | undefined;
  if (options.safetyChecks) {
    const relayGpio = options.safetyChecks.relayGpio ?? 16;
    if (options.safetyChecks.hysteresis) {
      hysteresis = analyzeRelayHysteresis(commands, { relayGpio });
      extraAlerts.push(...hysteresis.alerts);
    }
    if (options.safetyChecks.sensorSanity) {
      const relayPin = hal.pinState(relayGpio);
      const relayEnergized = relayPin.mode === "OUTPUT" && relayPin.level === "LOW";
      sensorSanity = checkSensorSanity(analogLevels, {
        sensorPins: options.safetyChecks.sensorPins,
        relayEnergized,
        relayGpio,
      });
      extraAlerts.push(...sensorSanity.alerts);
    }
  }
  const seen = new Set<string>();
  const alerts = [...halAlerts, ...circuitAlerts, ...extraAlerts].filter((a) => {
    const key = `${a.code}:${a.gpio}:${a.partId ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const snapshot = hal.snapshot(alerts);
  // A PWM pin passes its peak current for the duty fraction only, so report the average.
  for (const branch of branches) {
    if (branch.gpio !== null && branch.currentMa) branch.currentMa *= hal.drive(branch.gpio);
  }
  for (const pin of snapshot.pins) {
    const branch = branches.find((b) => b.gpio === pin.gpio);
    if (branch?.currentMa != null) pin.currentMa = Number(branch.currentMa.toFixed(2));
  }
  const hasTier2 =
    tier > 1 ||
    hardwareEvents.some((e) => e.device !== "adc" && e.device !== "wifi") ||
    Object.keys(analogLevels).length > 0;
  return {
    snapshot,
    branches,
    alerts,
    ...(hasTier2 ? { tier2: hal.tier2() } : {}),
    ...(hysteresis ? { hysteresis } : {}),
    ...(sensorSanity ? { sensorSanity } : {}),
  };
}
