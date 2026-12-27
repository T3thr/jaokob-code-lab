import { type EvidenceTier, type PinState, wokwiPinForGpio } from "@cp/curriculum-schema";
import {
  type CircuitAlert,
  checkAnalogRead,
  checkLedcAttach,
  checkPinMode,
  siliconMode,
} from "../solver/safety-guards.ts";

export type PinMode = "INPUT" | "OUTPUT" | "INPUT_PULLUP";
export type LogicLevel = Extract<PinState, "HIGH" | "LOW">;

/** Structurally matches @cp/code-runner PinCommand, so RunResult.pinCommands feeds the HAL directly. */
export type HalPinCommand =
  | { op: "pinMode"; pin: number; mode: PinMode; atMs?: number; step?: number }
  | { op: "digitalWrite"; pin: number; level: LogicLevel; atMs?: number; step?: number };

/** Structurally matches @cp/code-runner HardwareEvent, so RunResult.hardwareEvents feeds the HAL directly. */
export type HalHardwareEvent = { atMs?: number; step?: number } & (
  | { device: "ledc"; op: "attach"; pin: number; frequency: number; resolutionBits: number }
  | { device: "ledc"; op: "write"; pin: number; duty: number }
  | { device: "interrupt"; op: "attach"; pin: number; handler: string; mode: string }
  | { device: "wire"; op: "begin" }
  | { device: "wire"; op: "beginTransmission"; address: number }
  | { device: "wire"; op: "write"; value: number }
  | { device: "wire"; op: "endTransmission"; status: number }
  | { device: "lcd"; op: "init" | "begin" | "backlight" | "clear"; address: number }
  | { device: "lcd"; op: "setCursor"; address: number; column: number; row: number }
  | { device: "lcd"; op: "print"; address: number; text: string }
  | { device: "wifi"; op: "active"; active: boolean }
  | { device: "adc"; op: "read"; pin: number }
);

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

/** `net` is a GPIO, whose Wokwi name comes from the shared alias map, or a rail name such as "GND.1". */
const pin = (
  side: "left" | "right",
  position: number,
  label: string,
  net: number | string,
  role: string,
): BoardPin => {
  const gpio = typeof net === "number" ? net : null;
  const wokwiPin = typeof net === "number" ? wokwiPinForGpio(net) : net;
  if (wokwiPin === null) throw new Error(`GPIO ${net} has no Wokwi pin name`);
  return { side, position, label, gpio, wokwiPin, role };
};

// Rail names and GPIO aliases match wokwi-boards boards/esp32-devkit-c-v4/board.json.
/** docs/integration/sensor-network-hardware-map.md §3.3, viewed from the top with the antenna up. */
export const ESP32_DEVKITC_V4_PINOUT: readonly BoardPin[] = [
  pin("left", 1, "3V3", "3V3", "3.3 V supply rail"),
  pin("left", 2, "EN", "EN", "Chip enable (reset, active-low)"),
  pin("left", 3, "SVP", 36, "ADC1_CH0, input-only"),
  pin("left", 4, "SVN", 39, "ADC1_CH3, input-only"),
  pin("left", 5, "IO34", 34, "ADC1_CH6, input-only (Tier 2 potentiometer)"),
  pin("left", 6, "IO35", 35, "ADC1_CH7, input-only"),
  pin("left", 7, "IO32", 32, "ADC1_CH4, touch"),
  pin("left", 8, "IO33", 33, "ADC1_CH5 (Tier 1 LED5 + 330 Ω)"),
  pin("left", 9, "IO25", 25, "DAC1, ADC2_CH8 (Tier 1 LED4 + 330 Ω)"),
  pin("left", 10, "IO26", 26, "DAC2, ADC2_CH9 (Tier 1 LED2 + 330 Ω)"),
  pin("left", 11, "IO27", 27, "ADC2_CH7 (Tier 1 LED3 + 330 Ω)"),
  pin("left", 12, "IO14", 14, "ADC2_CH6"),
  pin("left", 13, "IO12", 12, "Strapping MTDI (flash voltage)"),
  pin("left", 14, "GND", "GND.1", "Ground"),
  pin("left", 15, "IO13", 13, "ADC2_CH4"),
  pin("left", 16, "SD2", 9, "SPI flash, never use"),
  pin("left", 17, "SD3", 10, "SPI flash, never use"),
  pin("left", 18, "CMD", 11, "SPI flash, never use"),
  pin("left", 19, "5V", "5V", "5 V from USB, never to a GPIO"),
  pin("right", 1, "GND", "GND.2", "Ground"),
  pin("right", 2, "IO23", 23, "VSPI MOSI (Tier 1 LED1 + 220 Ω)"),
  pin("right", 3, "IO22", 22, "I2C SCL"),
  pin("right", 4, "TXD0", 1, "UART0 TX (USB serial)"),
  pin("right", 5, "RXD0", 3, "UART0 RX (USB serial)"),
  pin("right", 6, "IO21", 21, "I2C SDA"),
  pin("right", 7, "GND", "GND.3", "Ground"),
  pin("right", 8, "IO19", 19, "VSPI MISO"),
  pin("right", 9, "IO18", 18, "VSPI SCK"),
  pin("right", 10, "IO5", 5, "Strapping, VSPI CS"),
  pin("right", 11, "IO17", 17, "UART2 TX"),
  pin("right", 12, "IO16", 16, "UART2 RX"),
  pin("right", 13, "IO4", 4, "ADC2_CH0 (Tier 1 button, INPUT_PULLUP)"),
  pin("right", 14, "IO0", 0, "Strapping (boot mode)"),
  pin("right", 15, "IO2", 2, "LED_BUILTIN, strapping"),
  pin("right", 16, "IO15", 15, "Strapping MTDO (boot log)"),
  pin("right", 17, "SD1", 8, "SPI flash, never use"),
  pin("right", 18, "SD0", 7, "SPI flash, never use"),
  pin("right", 19, "CLK", 6, "SPI flash, never use"),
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

/**
 * Bench Tier 2 (DR-W6-002), on GPIOs Tier 1 leaves free. ADC1 keeps working beside Wi-Fi, the I2C bus
 * runs at 3.3 V, and no actuator sits on a strapping pin.
 */
export const BENCH_TIER2 = {
  pot: { id: "pot1", label: "POT-1", gpio: 34 },
  ldr: { id: "ldr1", label: "LDR", gpio: 35 },
  lcd: { id: "lcd1", label: "LCD", sda: 21, scl: 22, addresses: [0x27, 0x3f] },
  relay: { id: "relay1", label: "RELAY1", gpio: 16 },
  motor: { id: "l298n1", motorId: "motor1", label: "L298N", in1: 17, in2: 19, ena: 18 },
} as const;

/** Where both Tier 2 sensors start: mid-scale, so a first analogRead() shows a value to move from. */
export const BENCH_TIER2_ANALOG: Readonly<Record<number, number>> = { 34: 2048, 35: 2048 };

export const BENCH_TIER2_PINS: readonly number[] = [34, 35, 21, 22, 16, 17, 19, 18];

export interface PinSnapshot {
  gpio: number;
  label: string;
  mode: PinMode | "UNSET";
  state: PinState;
  /** On a PWM pin this is the average, duty × 3.3 V. */
  volts: number;
  currentMa?: number;
  /** PWM duty, 0 to 100, on a pin ledcAttach() owns. */
  dutyPercent?: number;
}

export interface AnalogState {
  gpio: number;
  /** 12-bit ADC1 reading, 0 to 4095. */
  raw: number;
  volts: number;
}

export interface LcdState {
  address: number;
  columns: 16 | 20;
  rows: 2 | 4;
  backlight: boolean;
  /** `rows` strings of exactly `columns` characters. */
  lines: string[];
}

/** L298N truth table: brake is IN1 = IN2 = HIGH, stop is both LOW, coast is ENA off. */
export type MotorDirection = "cw" | "ccw" | "brake" | "stop" | "coast";

export interface Tier2State {
  pot: AnalogState;
  ldr: AnalogState;
  /** Initialized LCD backpacks, at most one per address in BENCH_TIER2.lcd. */
  lcds: LcdState[];
  relay: { gpio: number; energized: boolean };
  motor: { direction: MotorDirection; speedPercent: number };
  /** I2C addresses that acknowledged a Wire transmission. */
  i2cAcks: number[];
  interrupts: { gpio: number; handler: string; mode: string }[];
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
  applyEvents(events: readonly HalHardwareEvent[]): CircuitAlert[];
  /** Presses (shorts to GND) or releases the button wired to `gpio`. */
  setButton(gpio: number, pressed: boolean): void;
  digitalRead(gpio: number): LogicLevel;
  pinState(gpio: number): { mode: PinMode | "UNSET"; level: LogicLevel };
  /** Every configured pin with the level it reads now, for solveCircuit(). */
  pins(): Map<number, { mode: PinMode; level: LogicLevel }>;
  advance(ms: number): void;
  millis(): number;
  /** How hard an output drives, 0 to 1: the PWM duty, or 0 / 1 for a plain level. Inputs drive 0. */
  drive(gpio: number): number;
  /** The Bench Tier 2 devices as the pins, ADC levels and I2C traffic leave them. */
  tier2(): Tier2State;
  snapshot(alerts?: CircuitAlert[]): CircuitPinSnapshot;
}

export interface HalOptions {
  startMillis?: number;
  /** Tier 2 and up also list the Tier 2 pins in snapshot(). */
  tier?: 1 | 2 | 3;
  /** 12-bit readings on analog pins, e.g. { 34: 2048 }; out-of-range values are clamped. */
  analogLevels?: Readonly<Record<number, number>>;
  /** Fixes the LCD size; without it a sketch that addresses past 16×2 gets the 20×4 module. */
  lcdSize?: "16x2" | "20x4";
}

export const LOGIC_HIGH_VOLTS = 3.3;
export const ADC_MAX = 4095;
/** ESP32 V_IH: an input reads HIGH from 0.75 × VDD up. */
const INPUT_HIGH_VOLTS = 0.75 * LOGIC_HIGH_VOLTS;
const UINT32 = 2 ** 32;

/** Any number as a 12-bit reading; NaN and infinities read 0. */
const adcRaw = (value: number | undefined) =>
  value !== undefined && Number.isFinite(value)
    ? Math.min(ADC_MAX, Math.max(0, Math.round(value)))
    : 0;
const adcVolts = (raw: number) => (raw / ADC_MAX) * LOGIC_HIGH_VOLTS;

/** HD44780 display RAM: two 40-byte lines; rows 3 and 4 of a 20×4 continue rows 1 and 2. */
const LCD_RAM = 80;
const LCD_ROW_START = [0, 40, 20, 60] as const;
const BLANK = 0x20;
interface LcdDevice {
  ram: Uint8Array;
  cursor: number;
  backlight: boolean;
  large: boolean;
}

/** Virtual Arduino-ESP32: GPIO modes and latches, LEDC PWM, ADC levels, I2C LCD and a wrapping millis(). */
export function createEsp32Hal(options: HalOptions = {}): Esp32Hal {
  const pins = new Map<number, { mode: PinMode; level: LogicLevel }>();
  const pressed = new Set<number>();
  const analog = new Map<number, number>();
  for (const [gpio, raw] of Object.entries(options.analogLevels ?? {}))
    analog.set(Number(gpio), adcRaw(raw));
  /** Pins the LEDC peripheral owns; `ratio` is the duty as 0 to 1. */
  const ledc = new Map<number, { fullScale: number; ratio: number }>();
  const lcds = new Map<number, LcdDevice>();
  const i2cAcks = new Set<number>();
  let i2cAddress: number | null = null;
  const interrupts = new Map<number, { gpio: number; handler: string; mode: string }>();
  let wifiActive = false;
  let clockMs = 0;

  const read = (gpio: number): LogicLevel => {
    const state = pins.get(gpio);
    if (state?.mode === "OUTPUT") return state.level;
    if (pressed.has(gpio)) return "LOW";
    const raw = analog.get(gpio);
    if (raw !== undefined) return adcVolts(raw) >= INPUT_HIGH_VOLTS ? "HIGH" : "LOW";
    // INPUT_PULLUP idles at 3.3 V through ~45 kΩ; a bare INPUT floats and reads as LOW here.
    return state?.mode === "INPUT_PULLUP" ? "HIGH" : "LOW";
  };

  const tick = (atMs: number | undefined) => {
    if (atMs !== undefined && atMs > clockMs) clockMs = atMs;
  };
  const analogState = (gpio: number): AnalogState => {
    const raw = analog.get(gpio) ?? 0;
    return { gpio, raw, volts: adcVolts(raw) };
  };

  const applyLcd = (event: Extract<HalHardwareEvent, { device: "lcd" }>) => {
    if (!(BENCH_TIER2.lcd.addresses as readonly number[]).includes(event.address)) return;
    if (event.op === "init" || event.op === "begin") {
      lcds.set(event.address, {
        ram: new Uint8Array(LCD_RAM).fill(BLANK),
        cursor: 0,
        backlight: lcds.get(event.address)?.backlight ?? false,
        large: lcds.get(event.address)?.large ?? false,
      });
      return;
    }
    // Before init() the controller is still in its power-on mode, so nothing reaches the glass.
    const lcd = lcds.get(event.address);
    if (!lcd) return;
    if (event.op === "backlight") lcd.backlight = true;
    else if (event.op === "clear") {
      lcd.ram.fill(BLANK);
      lcd.cursor = 0;
    } else if (event.op === "setCursor") {
      const { column, row } = event;
      const start = LCD_ROW_START[row];
      if (start === undefined || !Number.isInteger(column) || column < 0) return;
      if (row > 1 || (column >= 16 && column < 20)) lcd.large = true;
      lcd.cursor = (start + column) % LCD_RAM;
    } else if (event.op === "print") {
      const bytes = new TextEncoder().encode(event.text);
      // Only the last 80 bytes can still be on the display, so a huge print stays bounded.
      const skip = Math.max(0, bytes.length - LCD_RAM);
      lcd.cursor = (lcd.cursor + skip) % LCD_RAM;
      for (const byte of bytes.subarray(skip)) {
        lcd.ram[lcd.cursor] = byte;
        lcd.cursor = (lcd.cursor + 1) % LCD_RAM;
      }
    }
  };
  const lcdState = (address: number, lcd: LcdDevice): LcdState => {
    const large = options.lcdSize ? options.lcdSize === "20x4" : lcd.large;
    const columns = large ? 20 : 16;
    const rows = large ? 4 : 2;
    // The A00 character ROM has no Thai or control glyphs; show those bytes as an empty box.
    const line = (start: number) =>
      Array.from(lcd.ram.subarray(start, start + columns), (byte) =>
        byte >= BLANK && byte <= 0x7d ? String.fromCharCode(byte) : "□",
      ).join("");
    return {
      address,
      columns,
      rows,
      backlight: lcd.backlight,
      lines: LCD_ROW_START.slice(0, rows).map(line),
    };
  };

  const hal: Esp32Hal = {
    applyCommands(commands) {
      const alerts: CircuitAlert[] = [];
      for (const command of commands) {
        tick(command.atMs);
        // Check first, then latch only what the silicon can do.
        if (command.op === "pinMode") {
          alerts.push(...checkPinMode(command.pin, command.mode));
          const mode = siliconMode(command.pin, command.mode);
          // Core 3.x hands the pin back from LEDC to GPIO here.
          ledc.delete(command.pin);
          if (mode) pins.set(command.pin, { mode, level: "LOW" });
        } else if (!ledc.has(command.pin)) {
          // (Core 3.x ignores digitalWrite() on a pin LEDC owns.)
          const state = pins.get(command.pin);
          if (state?.mode !== "OUTPUT") alerts.push(...checkPinMode(command.pin, "OUTPUT"));
          if (siliconMode(command.pin, "OUTPUT")) {
            pins.set(command.pin, { mode: state?.mode ?? "INPUT", level: command.level });
          }
        }
      }
      return alerts;
    },
    applyEvents(events) {
      const alerts: CircuitAlert[] = [];
      for (const event of events) {
        tick(event.atMs);
        if (event.device === "lcd") applyLcd(event);
        else if (event.device === "wifi") wifiActive = event.active;
        else if (event.device === "adc") alerts.push(...checkAnalogRead(event.pin, wifiActive));
        else if (event.device === "interrupt")
          interrupts.set(event.pin, {
            gpio: event.pin,
            handler: event.handler,
            mode: event.mode,
          });
        else if (event.device === "wire") {
          if (event.op === "beginTransmission") i2cAddress = event.address;
          else if (event.op === "endTransmission") {
            // 7-bit addresses only, so the set stays bounded.
            if (event.status === 0 && i2cAddress !== null && i2cAddress >= 0 && i2cAddress < 128)
              i2cAcks.add(i2cAddress);
            i2cAddress = null;
          }
        } else if (event.op === "attach") {
          const { pin, resolutionBits: bits } = event;
          alerts.push(...checkLedcAttach(pin));
          const valid = Number.isInteger(bits) && bits >= 1 && bits <= 20;
          if (!valid || siliconMode(pin, "OUTPUT") !== "OUTPUT") continue;
          ledc.set(pin, { fullScale: 2 ** bits - 1, ratio: 0 });
          pins.set(pin, { mode: "OUTPUT", level: "LOW" });
        } else {
          const channel = ledc.get(event.pin);
          if (!channel || !Number.isFinite(event.duty)) continue;
          channel.ratio = Math.min(1, Math.max(0, event.duty / channel.fullScale));
          pins.set(event.pin, { mode: "OUTPUT", level: channel.ratio > 0 ? "HIGH" : "LOW" });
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
    drive(gpio) {
      const state = pins.get(gpio);
      if (state?.mode !== "OUTPUT") return 0;
      return ledc.get(gpio)?.ratio ?? (state.level === "HIGH" ? 1 : 0);
    },
    tier2() {
      const { pot, ldr, relay, motor } = BENCH_TIER2;
      const [in1, in2, ena] = [motor.in1, motor.in2, motor.ena].map(hal.drive) as [
        number,
        number,
        number,
      ];
      const direction: MotorDirection =
        ena === 0 ? "coast" : in1 && in2 ? "brake" : in1 ? "cw" : in2 ? "ccw" : "stop";
      const turning = direction === "cw" || direction === "ccw";
      return {
        pot: analogState(pot.gpio),
        ldr: analogState(ldr.gpio),
        lcds: [...lcds].map(([address, lcd]) => lcdState(address, lcd)),
        // Active-Low: the opto LED conducts only while an OUTPUT sinks it to 0 V.
        relay: {
          gpio: relay.gpio,
          energized: pins.get(relay.gpio)?.mode === "OUTPUT" && read(relay.gpio) === "LOW",
        },
        motor: {
          direction,
          speedPercent: turning ? Math.round(ena * Math.max(in1, in2) * 100) : 0,
        },
        i2cAcks: [...i2cAcks],
        interrupts: [...interrupts.values()],
      };
    },
    snapshot(alerts = []) {
      const bench =
        (options.tier ?? 1) > 1 ? [...BENCH_TIER1_PINS, ...BENCH_TIER2_PINS] : BENCH_TIER1_PINS;
      const gpios = [...new Set([...bench, ...pins.keys()])].sort((a, b) => a - b);
      return {
        tool: "read_circuit_pin_state",
        evidenceTier: "E3",
        board: "ESP32-DevKitC V4 / NodeMCU-32S",
        millis: hal.millis(),
        pins: gpios.map((gpio) => {
          const { mode, level } = hal.pinState(gpio);
          const pwm = ledc.get(gpio);
          const raw = mode === "OUTPUT" ? undefined : analog.get(gpio);
          return {
            gpio,
            label: ESP32_DEVKITC_V4_PINOUT.find((p) => p.gpio === gpio)?.label ?? `GPIO${gpio}`,
            mode,
            state: pwm ? "PWM" : mode === "INPUT_PULLUP" ? "INPUT_PULLUP" : level,
            volts: pwm
              ? pwm.ratio * LOGIC_HIGH_VOLTS
              : raw !== undefined
                ? adcVolts(raw)
                : level === "HIGH"
                  ? LOGIC_HIGH_VOLTS
                  : 0,
            ...(pwm ? { dutyPercent: Math.round(pwm.ratio * 100) } : {}),
          };
        }),
        alerts,
      };
    },
  };
  return hal;
}
