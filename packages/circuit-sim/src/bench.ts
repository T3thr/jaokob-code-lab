import { exportBenchDiagram } from "./export/wokwi-exporter.ts";
import {
  BENCH_TIER1,
  type CircuitPinSnapshot,
  createEsp32Hal,
  type HalPinCommand,
} from "./hal/esp32-hal.ts";
import { type LedBranch, solveCircuit } from "./solver/dc-nodal-solver.ts";
import type { CircuitAlert } from "./solver/safety-guards.ts";

export interface BenchState {
  snapshot: CircuitPinSnapshot;
  branches: LedBranch[];
  alerts: CircuitAlert[];
}

/**
 * One frame of the Virtual ESP32 Bench: replays a sketch's pin commands on the HAL, applies the
 * GPIO 4 button, solves the Bench Tier 1 circuit and returns what the UI and JaoKob read.
 */
export function simulateBench(
  commands: readonly HalPinCommand[],
  options: { buttonPressed?: boolean; startMillis?: number; elapsedMs?: number } = {},
): BenchState {
  const hal = createEsp32Hal({ startMillis: options.startMillis });
  const halAlerts = hal.applyCommands(commands);
  // The runner's clock usually ends after its last pin command (e.g. a final delay(1000)).
  const lastAt = commands.reduce((latest, c) => Math.max(latest, c.atMs ?? 0), 0);
  if (options.elapsedMs !== undefined && options.elapsedMs > lastAt)
    hal.advance(options.elapsedMs - lastAt);
  hal.setButton(BENCH_TIER1.button.gpio, options.buttonPressed ?? false);
  const pressed = new Set(options.buttonPressed ? [BENCH_TIER1.button.id] : []);
  const { branches, alerts: circuitAlerts } = solveCircuit(
    exportBenchDiagram(),
    hal.pins(),
    pressed,
  );
  const seen = new Set<string>();
  const alerts = [...halAlerts, ...circuitAlerts].filter((a) => {
    const key = `${a.code}:${a.gpio}:${a.partId ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const snapshot = hal.snapshot(alerts);
  for (const pin of snapshot.pins) {
    const branch = branches.find((b) => b.gpio === pin.gpio);
    if (branch?.currentMa != null) pin.currentMa = Number(branch.currentMa.toFixed(2));
  }
  return { snapshot, branches, alerts };
}
