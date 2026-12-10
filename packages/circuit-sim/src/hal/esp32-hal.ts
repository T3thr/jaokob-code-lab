import type { EvidenceTier, PinState } from "@cp/curriculum-schema";
import { type CircuitAlert, checkPinMode, siliconMode } from "../solver/safety-guards.ts";

export type PinMode = "INPUT" | "OUTPUT" | "INPUT_PULLUP";
export type LogicLevel = Extract<PinState, "HIGH" | "LOW">;

/** Structurally matches @cp/code-runner PinCommand, so RunResult.pinCommands feeds the HAL directly. */
export type HalPinCommand =
  | { op: "pinMode"; pin: number; mode: PinMode; atMs?: number }
  | { op: "digitalWrite"; pin: number; level: LogicLevel; atMs?: number };

export interface BoardPin {
  side: "left" | "right";
  /** 1–19, top (antenna) to bottom (USB). */
  position: number;
  /** Silkscreen label shared by ESP32-DevKitC V4 and NodeMCU-32S. */
  label: string;
  gpio: number | null;
  /** Endpoint name in a Wokwi board-esp32-devkit-c-v4 diagram.json ("esp:<wokwiPin>"). */
  wokwiPin: string;
  role: string;
}

const pin = (
  side: "left" | "right",
  position: number,
  label: string,
  gpio: number | null,
  wokwiPin: string,
  role: string,
): BoardPin => ({
  side,
  position,
  label,
  gpio,
  wokwiPin,
  role,
});

// shortcut: numeric GPIO names, GND.1, TX and RX are proven by LAB01 diagram.json; VP/VN, flash and other GND.n names follow wokwi-esp32-devkit-v1, verify against Wokwi's board-esp32-devkit-c-v4 when Phase 2 adds Wokwi import
/** docs/integration/sensor-network-hardware-map.md §3.3, viewed from the top with the antenna up. */
export const ESP32_DEVKITC_V4_PINOUT: readonly BoardPin[] = [
  pin("left", 1, "3V3", null, "3V3", "3.3 V supply rail"),
  pin("left", 2, "EN", null, "EN", "Chip enable (reset, active-low)"),
  pin("left", 3, "SVP", 36, "VP", "ADC1_CH0, input-only"),
  pin("left", 4, "SVN", 39, "VN", "ADC1_CH3, input-only"),
  pin("left", 5, "IO34", 34, "34", "ADC1_CH6, input-only (Tier 2 potentiometer)"),
  pin("left", 6, "IO35", 35, "35", "ADC1_CH7, input-only"),
  pin("left", 7, "IO32", 32, "32", "ADC1_CH4, touch"),
  pin("left", 8, "IO33", 33, "33", "ADC1_CH5 (Tier 1 LED5 + 330 Ω)"),
  pin("left", 9, "IO25", 25, "25", "DAC1, ADC2_CH8 (Tier 1 LED4 + 330 Ω)"),
  pin("left", 10, "IO26", 26, "26", "DAC2, ADC2_CH9 (Tier 1 LED2 + 330 Ω)"),
  pin("left", 11, "IO27", 27, "27", "ADC2_CH7 (Tier 1 LED3 + 330 Ω)"),
  pin("left", 12, "IO14", 14, "14", "ADC2_CH6"),
  pin("left", 13, "IO12", 12, "12", "Strapping MTDI (flash voltage)"),
  pin("left", 14, "GND", null, "GND.1", "Ground"),
  pin("left", 15, "IO13", 13, "13", "ADC2_CH4"),
  pin("left", 16, "SD2", 9, "D2", "SPI flash, never use"),
  pin("left", 17, "SD3", 10, "D3", "SPI flash, never use"),
  pin("left", 18, "CMD", 11, "CMD", "SPI flash, never use"),
  pin("left", 19, "5V", null, "5V", "5 V from USB, never to a GPIO"),
  pin("right", 1, "GND", null, "GND.3", "Ground"),
  pin("right", 2, "IO23", 23, "23", "VSPI MOSI (Tier 1 LED1 + 220 Ω)"),
  pin("right", 3, "IO22", 22, "22", "I2C SCL"),
  pin("right", 4, "TXD0", 1, "TX", "UART0 TX (USB serial)"),
  pin("right", 5, "RXD0", 3, "RX", "UART0 RX (USB serial)"),
  pin("right", 6, "IO21", 21, "21", "I2C SDA"),
  pin("right", 7, "GND", null, "GND.2", "Ground"),
  pin("right", 8, "IO19", 19, "19", "VSPI MISO"),
  pin("right", 9, "IO18", 18, "18", "VSPI SCK"),
  pin("right", 10, "IO5", 5, "5", "Strapping, VSPI CS"),
  pin("right", 11, "IO17", 17, "17", "UART2 TX"),
  pin("right", 12, "IO16", 16, "16", "UART2 RX"),
  pin("right", 13, "IO4", 4, "4", "ADC2_CH0 (Tier 1 button, INPUT_PULLUP)"),
  pin("right", 14, "IO0", 0, "0", "Strapping (boot mode)"),
  pin("right", 15, "IO2", 2, "2", "LED_BUILTIN, strapping"),
  pin("right", 16, "IO15", 15, "15", "Strapping MTDO (boot log)"),
  pin("right", 17, "SD1", 8, "D1", "SPI flash, never use"),
  pin("right", 18, "SD0", 7, "D0", "SPI flash, never use"),
  pin("right", 19, "CLK", 6, "CLK", "SPI flash, never use"),
];

export interface BenchLed {
  id: string;
  resistorId: string;
  label: string;
  gpio: number;
  ohms: number;
  color: string;
}

/** Bench Tier 1 (hardware map §3.1). LED colors stay in the V_F ≈ 2.0 V family the solver models. */
export const BENCH_TIER1 = {
  leds: [
    { id: "led1", resistorId: "r1", label: "LED1", gpio: 23, ohms: 220, color: "red" },
    { id: "led2", resistorId: "r2", label: "LED2", gpio: 26, ohms: 330, color: "green" },
    { id: "led3", resistorId: "r3", label: "LED3", gpio: 27, ohms: 330, color: "yellow" },
    { id: "led4", resistorId: "r4", label: "LED4", gpio: 25, ohms: 330, color: "orange" },
    { id: "led5", resistorId: "r5", label: "LED5", gpio: 33, ohms: 330, color: "red" },
  ] satisfies BenchLed[],
  builtinLedGpio: 2,
  button: { id: "btn1", label: "BTN1", gpio: 4 },
} as const;

export const BENCH_TIER1_PINS: readonly number[] = [23, 2, 26, 27, 25, 33, 4];

export interface PinSnapshot {
  gpio: number;
  label: string;
  mode: PinMode | "UNSET";
  state: PinState;
  volts: number;
  currentMa?: number;
}

/** Payload of JaoKob's read_circuit_pin_state tool; always E3 because it comes from the simulator. */
export interface CircuitPinSnapshot {
  tool: "read_circuit_pin_state";
  evidenceTier: Extract<EvidenceTier, "E3">;
  board: "ESP32-DevKitC V4 / NodeMCU-32S";
  millis: number;
  pins: PinSnapshot[];
  alerts: CircuitAlert[];
}

export interface Esp32Hal {
  applyCommands(commands: readonly HalPinCommand[]): CircuitAlert[];
  /** Presses (shorts to GND) or releases the button wired to `gpio`. */
  setButton(gpio: number, pressed: boolean): void;
  digitalRead(gpio: number): LogicLevel;
  pinState(gpio: number): { mode: PinMode | "UNSET"; level: LogicLevel };
  /** Every configured pin with the level it reads now, for solveCircuit(). */
  pins(): Map<number, { mode: PinMode; level: LogicLevel }>;
  advance(ms: number): void;
  millis(): number;
  snapshot(alerts?: CircuitAlert[]): CircuitPinSnapshot;
}

export const LOGIC_HIGH_VOLTS = 3.3;
const UINT32 = 2 ** 32;

/** Virtual Arduino-ESP32 GPIO block: modes, output latches, Active-Low buttons and a wrapping millis(). */
export function createEsp32Hal(options: { startMillis?: number } = {}): Esp32Hal {
  const pins = new Map<number, { mode: PinMode; level: LogicLevel }>();
  const pressed = new Set<number>();
  let clockMs = 0;

  const read = (gpio: number): LogicLevel => {
    const state = pins.get(gpio);
    if (state?.mode === "OUTPUT") return state.level;
    if (pressed.has(gpio)) return "LOW";
    // INPUT_PULLUP idles at 3.3 V through ~45 kΩ; a bare INPUT floats and reads as LOW here.
    return state?.mode === "INPUT_PULLUP" ? "HIGH" : "LOW";
  };

  const hal: Esp32Hal = {
    applyCommands(commands) {
      const alerts: CircuitAlert[] = [];
      for (const command of commands) {
        if (command.atMs !== undefined && command.atMs > clockMs) clockMs = command.atMs;
        // Check first, then latch only what the silicon can do.
        if (command.op === "pinMode") {
          alerts.push(...checkPinMode(command.pin, command.mode));
          const mode = siliconMode(command.pin, command.mode);
          if (mode) pins.set(command.pin, { mode, level: "LOW" });
        } else {
          const state = pins.get(command.pin);
          if (state?.mode !== "OUTPUT") alerts.push(...checkPinMode(command.pin, "OUTPUT"));
          if (siliconMode(command.pin, "OUTPUT")) {
            pins.set(command.pin, { mode: state?.mode ?? "INPUT", level: command.level });
          }
        }
      }
      return alerts;
    },
    setButton(gpio, isPressed) {
      if (isPressed) pressed.add(gpio);
      else pressed.delete(gpio);
    },
    digitalRead: read,
    pinState(gpio) {
      return { mode: pins.get(gpio)?.mode ?? "UNSET", level: read(gpio) };
    },
    pins() {
      return new Map([...pins].map(([gpio, { mode }]) => [gpio, { mode, level: read(gpio) }]));
    },
    advance(ms) {
      clockMs += ms;
    },
    millis() {
      return ((((options.startMillis ?? 0) + clockMs) % UINT32) + UINT32) % UINT32;
    },
    snapshot(alerts = []) {
      const gpios = [...new Set([...BENCH_TIER1_PINS, ...pins.keys()])].sort((a, b) => a - b);
      return {
        tool: "read_circuit_pin_state",
        evidenceTier: "E3",
        board: "ESP32-DevKitC V4 / NodeMCU-32S",
        millis: hal.millis(),
        pins: gpios.map((gpio) => {
          const { mode, level } = hal.pinState(gpio);
          return {
            gpio,
            label: ESP32_DEVKITC_V4_PINOUT.find((p) => p.gpio === gpio)?.label ?? `GPIO${gpio}`,
            mode,
            state: mode === "INPUT_PULLUP" ? "INPUT_PULLUP" : level,
            volts: level === "HIGH" ? LOGIC_HIGH_VOLTS : 0,
          };
        }),
        alerts,
      };
    },
  };
  return hal;
}
