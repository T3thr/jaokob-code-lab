// Headless entry: pure TypeScript, no React, DOM, AI SDK or secrets (DR-W2-002). UI lives in ./elements.
export { type BenchOptions, type BenchState, simulateBench } from "./bench.ts";
export {
  type ExportOptions,
  exportBenchDiagram,
  serializeDiagram,
} from "./export/wokwi-exporter.ts";
export * from "./hal/esp32-hal.ts";
export * from "./solver/dc-nodal-solver.ts";
export * from "./solver/safety-guards.ts";
