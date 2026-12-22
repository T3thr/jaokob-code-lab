// Bench Tier 2 (DR-W6-002): HAL physics, the HardwareEvent bridge, wiring guards and the Tier 2 export.
import { createHash } from "node:crypto";
import { type CircuitDiagram, CircuitDiagramSchema } from "@cp/curriculum-schema";
import { describe, expect, it } from "vitest";
import { simulateBench } from "./bench.ts";
import { exportBenchDiagram, serializeDiagram } from "./export/wokwi-exporter.ts";
import {
  BENCH_TIER1_PINS,
  BENCH_TIER2_PINS,
  ESP32_DEVKITC_V4_PINOUT,
  type HalHardwareEvent,
  type HalPinCommand,
} from "./hal/esp32-hal.ts";
import { solveCircuit } from "./solver/dc-nodal-solver.ts";
import { type CircuitAlert, checkLedcAttach } from "./solver/safety-guards.ts";

const out = (pin: number, level: "HIGH" | "LOW", atMs = 0): HalPinCommand[] => [
  { op: "pinMode", pin, mode: "OUTPUT", atMs },
  { op: "digitalWrite", pin, level, atMs },
];
const attach = (pin: number, resolutionBits = 8, atMs = 0): HalHardwareEvent => ({
  device: "ledc",
  op: "attach",
  pin,
  frequency: 5000,
  resolutionBits,
  atMs,
});
const duty = (pin: number, value: number, atMs = 0): HalHardwareEvent => ({
  device: "ledc",
  op: "write",
  pin,
  duty: value,
  atMs,
});
const lcd = (address: number, ...ops: (string | [number, number])[]): HalHardwareEvent[] =>
  ops.map((op) =>
    Array.isArray(op)
      ? { device: "lcd", op: "setCursor", address, column: op[0], row: op[1] }
      : op === "init" || op === "clear" || op === "backlight"
        ? { device: "lcd", op, address }
        : { device: "lcd", op: "print", address, text: op },
  );
const tier2 = (
  hardwareEvents: HalHardwareEvent[],
  commands: HalPinCommand[] = [],
  analogLevels?: Record<number, number>,
) => {
  const state = simulateBench(commands, { tier: 2, hardwareEvents, analogLevels }).tier2;
  if (!state) throw new Error("no tier2 state");
  return state;
};
const codes = (alerts: CircuitAlert[]) => alerts.map((a) => `${a.code}@${a.gpio}`);

describe("Bench Tier 1 stays the default", () => {
  it("keeps the exported diagram byte-identical to the Wave 5 file", () => {
    const text = serializeDiagram(exportBenchDiagram());
    expect(createHash("sha256").update(text).digest("hex")).toBe(
      "88c95f386112b07ed32e980160f4362d4ac02a17d251f6c27a15025cea19dba0",
    );
    expect(serializeDiagram(exportBenchDiagram({ tier: 1 }))).toBe(text);
  });

  it("adds tier2 state only when a Tier 2 input is present", () => {
    expect(simulateBench(out(23, "HIGH"))).not.toHaveProperty("tier2");
    expect(simulateBench([], { hardwareEvents: [], analogLevels: {} })).not.toHaveProperty("tier2");
    for (const options of [{ tier: 2 }, { hardwareEvents: [attach(18)] }, { analogLevels: { 34: 1 } }])
      expect(simulateBench([], options as object)).toHaveProperty("tier2");
  });

  it("puts Tier 2 on pins that Tier 1, flash, UART0 and strapping leave free", () => {
    expect(new Set([...BENCH_TIER1_PINS, ...BENCH_TIER2_PINS]).size).toBe(7 + 8);
    for (const gpio of [0, 1, 2, 3, 6, 7, 8, 9, 10, 11, 12, 15])
      expect(BENCH_TIER2_PINS).not.toContain(gpio);
  });

  it("numbers the ground pins as Wokwi's board does: GND.2 top right, GND.3 below IO21", () => {
    const grounds = ESP32_DEVKITC_V4_PINOUT.filter((p) => p.label === "GND");
    expect(grounds.map((p) => [p.side, p.position, p.wokwiPin])).toEqual([
      ["left", 14, "GND.1"],
      ["right", 1, "GND.2"],
      ["right", 7, "GND.3"],
    ]);
  });
});

describe("ADC1 levels", () => {
  it("maps 0–4095 to 0–3.3 V and clamps anything else", () => {
    const { pot, ldr } = tier2([], [], { 34: 4095, 35: 0 });
    expect(pot).toEqual({ gpio: 34, raw: 4095, volts: 3.3 });
    expect(ldr).toEqual({ gpio: 35, raw: 0, volts: 0 });
    expect(tier2([], [], { 34: 2048 }).pot.volts).toBeCloseTo(1.6504, 4);
    expect(tier2([], [], { 34: 9999, 35: -5 })).toMatchObject({ pot: { raw: 4095 }, ldr: { raw: 0 } });
    expect(tier2([], [], { 34: Number.NaN }).pot).toEqual({ gpio: 34, raw: 0, volts: 0 });
  });

  it("shows the analog voltage on the pin, which the sensor keeps from floating", () => {
    const bench = simulateBench([{ op: "pinMode", pin: 34, mode: "INPUT" }], {
      tier: 2,
      analogLevels: { 34: 1024 },
    });
    expect(bench.snapshot.pins.find((p) => p.gpio === 34)?.volts).toBeCloseTo(0.825, 3);
    expect(bench.alerts).toEqual([]);
  });
});

describe("LEDC PWM", () => {
  it("scales duty by 2 ** bits - 1 and reports state PWM", () => {
    const pin = (events: HalHardwareEvent[]) =>
      simulateBench([], { tier: 2, hardwareEvents: events }).snapshot.pins.find((p) => p.gpio === 18);
    expect(pin([attach(18, 8), duty(18, 255)])).toMatchObject({ state: "PWM", dutyPercent: 100, volts: 3.3 });
    expect(pin([attach(18, 12), duty(18, 2048)])).toMatchObject({ state: "PWM", dutyPercent: 50 });
    // 2 ** bits is a legal "always on" duty; it must not read over 3.3 V.
    expect(pin([attach(18, 1), duty(18, 2)])).toMatchObject({ dutyPercent: 100, volts: 3.3 });
    expect(pin([attach(18, 8)])).toMatchObject({ state: "PWM", dutyPercent: 0, volts: 0 });
  });

  it("never yields NaN from a broken resolution or duty", () => {
    for (const events of [
      [attach(18, Number.NaN), duty(18, 10)],
      [attach(18, 0), duty(18, 10)],
      [attach(18, 8), duty(18, Number.NaN)],
      [duty(18, 10)],
    ]) {
      const bench = simulateBench([], { tier: 2, hardwareEvents: events });
      for (const p of bench.snapshot.pins) expect(Number.isFinite(p.volts)).toBe(true);
      expect(bench.tier2?.motor).toEqual({ direction: "coast", speedPercent: 0 });
    }
  });

  it("rejects flash pins 6–11 and input-only pins 34–39", () => {
    for (const gpio of [6, 11]) expect(codes(checkLedcAttach(gpio))).toEqual([`spi-flash-pin@${gpio}`]);
    for (const gpio of [34, 39]) expect(codes(checkLedcAttach(gpio))).toEqual([`input-only-pin@${gpio}`]);
    expect(checkLedcAttach(18)).toEqual([]);
    const bench = simulateBench([], { tier: 2, hardwareEvents: [attach(6), duty(6, 9), attach(34), duty(34, 9)] });
    expect(codes(bench.alerts)).toEqual(["spi-flash-pin@6", "input-only-pin@34"]);
    expect(bench.snapshot.pins.some((p) => p.state === "PWM")).toBe(false);
  });

  it("follows the order of pinMode() and ledcAttach(), by time and then by step", () => {
    const at = (gpio: number, commands: HalPinCommand[], hardwareEvents: HalHardwareEvent[]) =>
      simulateBench(commands, { tier: 2, hardwareEvents }).snapshot.pins.find((p) => p.gpio === gpio)?.state;
    expect(at(18, out(18, "LOW", 0), [attach(18, 8, 5), duty(18, 9, 5)])).toBe("PWM");
    expect(at(18, out(18, "HIGH", 9), [attach(18, 8, 5), duty(18, 9, 5)])).toBe("HIGH");
    const mode = { op: "pinMode", pin: 18, mode: "OUTPUT", atMs: 0 } as const;
    expect(at(18, [{ ...mode, step: 7 }], [{ ...attach(18), step: 3 }])).toBe("LOW");
    expect(at(18, [{ ...mode, step: 1 }], [{ ...attach(18), step: 3 }])).toBe("PWM");
  });

  it("averages LED current over the duty cycle", () => {
    const bench = simulateBench([], { hardwareEvents: [attach(23, 8), duty(23, 51)] });
    const led = bench.branches.find((b) => b.ledId === "led1");
    expect(led?.lit).toBe(true);
    expect(led?.currentMa).toBeCloseTo(5.909 * 0.2, 2);
  });
});

describe("I2C LCD framebuffer", () => {
  it("shows text only after init(), at the cursor, on 0x27 and 0x3F", () => {
    expect(tier2(lcd(0x27, "hidden")).lcds).toEqual([]);
    const [first, second] = tier2([
      ...lcd(0x27, "init", "backlight", "Temp", [3, 1], "25 C"),
      ...lcd(0x3f, "init", "B"),
      ...lcd(0x20, "init", "no such module"),
    ]).lcds;
    expect(first).toEqual({
      address: 0x27,
      columns: 16,
      rows: 2,
      backlight: true,
      lines: ["Temp            ", "   25 C         "],
    });
    expect(second).toMatchObject({ address: 0x3f, backlight: false, lines: ["B".padEnd(16), " ".repeat(16)] });
  });

  it("clears, and drops text that runs off a 16×2 line", () => {
    const text = (...ops: (string | [number, number])[]) => tier2(lcd(0x27, "init", ...ops)).lcds[0]?.lines;
    expect(text("old", "clear", "new")).toEqual(["new".padEnd(16), " ".repeat(16)]);
    expect(text("0123456789ABCDEFxyz")).toEqual(["0123456789ABCDEF", " ".repeat(16)]);
    expect(text([99, 9], "z", [-1, 0], "y")).toEqual(["zy".padEnd(16), " ".repeat(16)]);
  });

  it("grows to 20×4 when the sketch addresses it, or as the diagram says", () => {
    const [big] = tier2(lcd(0x27, "init", [0, 3], "row four")).lcds;
    expect(big).toMatchObject({ columns: 20, rows: 4 });
    expect(big?.lines).toEqual([" ".repeat(20), " ".repeat(20), " ".repeat(20), "row four".padEnd(20)]);
    const diagram = (type: "wokwi-lcd1602" | "wokwi-lcd2004") => ({
      ...exportBenchDiagram(),
      parts: [...exportBenchDiagram().parts, { type, id: "lcd1" }],
    });
    const size = (type: "wokwi-lcd1602" | "wokwi-lcd2004") =>
      simulateBench([], { diagram: diagram(type), hardwareEvents: lcd(0x27, "init", [0, 3], "x") }).tier2?.lcds[0]
        ?.columns;
    expect([size("wokwi-lcd1602"), size("wokwi-lcd2004")]).toEqual([16, 20]);
  });

  it("stays bounded on a huge print and boxes bytes the LCD has no glyph for", () => {
    const [state] = tier2(lcd(0x27, "init", `${"x".repeat(1_000_000)}END`)).lcds;
    expect(state?.lines.join("")).toHaveLength(32);
    // Thai is 3 UTF-8 bytes, and println's \r\n are raw bytes to the controller.
    expect(tier2(lcd(0x27, "init", "กA\r\n")).lcds[0]?.lines[0]).toBe("□□□A□□".padEnd(16));
  });

  it("records acknowledged addresses and attached interrupts", () => {
    const state = tier2([
      { device: "wire", op: "begin" },
      { device: "wire", op: "beginTransmission", address: 0x27 },
      { device: "wire", op: "write", value: 1 },
      { device: "wire", op: "endTransmission", status: 0 },
      { device: "wire", op: "beginTransmission", address: 0x50 },
      { device: "wire", op: "endTransmission", status: 2 },
      { device: "interrupt", op: "attach", pin: 4, handler: "onPress", mode: "FALLING" },
    ]);
    expect(state.i2cAcks).toEqual([0x27]);
    expect(state.interrupts).toEqual([{ gpio: 4, handler: "onPress", mode: "FALLING" }]);
  });
});

describe("Active-Low opto-relay and L298N", () => {
  it("energizes the relay only while GPIO 16 is driven LOW", () => {
    expect(tier2([]).relay).toEqual({ gpio: 16, energized: false });
    expect(tier2([], out(16, "HIGH")).relay.energized).toBe(false);
    expect(tier2([], out(16, "LOW")).relay.energized).toBe(true);
    // The trap: pinMode(OUTPUT) alone already sinks the pin.
    expect(tier2([], [{ op: "pinMode", pin: 16, mode: "OUTPUT" }]).relay.energized).toBe(true);
    expect(tier2([], [{ op: "pinMode", pin: 16, mode: "INPUT_PULLUP" }]).relay.energized).toBe(false);
  });

  it.each([
    ["HIGH", "LOW", 255, "cw", 100],
    ["LOW", "HIGH", 128, "ccw", 50],
    ["HIGH", "HIGH", 255, "brake", 0],
    ["LOW", "LOW", 255, "stop", 0],
    ["HIGH", "LOW", 0, "coast", 0],
  ] as const)("IN1 %s, IN2 %s, ENA duty %i → %s at %i%%", (in1, in2, ena, direction, speedPercent) => {
    const commands = [...out(17, in1), ...out(19, in2)];
    expect(tier2([attach(18), duty(18, ena)], commands).motor).toEqual({ direction, speedPercent });
  });

  it("runs at full speed with ENA driven HIGH, and coasts with ENA never configured", () => {
    const run = [...out(17, "HIGH"), ...out(19, "LOW")];
    expect(tier2([], [...run, ...out(18, "HIGH")]).motor).toEqual({ direction: "cw", speedPercent: 100 });
    expect(tier2([], run).motor.direction).toBe("coast");
  });
});

type Part = CircuitDiagram["parts"][number];
const board = (parts: Part[], wires: [string, string][]): CircuitDiagram => ({
  version: 1,
  author: "test",
  editor: "wokwi",
  parts: [{ type: "board-esp32-devkit-c-v4", id: "esp" }, ...parts],
  connections: wires.map(([from, to]) => [from, to, "green"]),
});
const alertsOf = (parts: Part[], wires: [string, string][]) =>
  solveCircuit(board(parts, wires), new Map()).alerts;
const coil: Part = { type: "wokwi-ks2e-m-dc5", id: "k1" };
const diode: Part = { type: "cp-diode-1n4007", id: "d1" };
const r = (id: string, value = "4700"): Part => ({ type: "wokwi-resistor", id, attrs: { value } });

describe("relay-missing-flyback", () => {
  const supply: [string, string][] = [
    ["esp:5V", "k1:COIL1"],
    ["k1:COIL2", "q1:C"],
  ];
  // The transistor is not a schema part, so solveCircuit only sees its open end.
  const clamp = (k: string, a: string): [string, string][] => [
    ["d1:K", k],
    ["d1:A", a],
  ];

  it("flags a coil on a bare GPIO, with or without a diode, and names V = -L × (dI ÷ dt)", () => {
    const wires: [string, string][] = [
      ["esp:16", "k1:COIL1"],
      ["k1:COIL2", "esp:GND.1"],
    ];
    const [alert] = alertsOf([coil], wires);
    expect(alert).toMatchObject({ code: "relay-missing-flyback", severity: "danger", gpio: 16, partId: "k1" });
    expect(alert?.message).toContain("V = -L × (dI ÷ dt)");
    expect(codes(alertsOf([coil, diode], [...wires, ...clamp("k1:COIL1", "k1:COIL2")]))).toEqual([
      "relay-missing-flyback@16",
    ]);
    // A series resistor does not turn a GPIO into a coil driver.
    expect(
      codes(
        alertsOf([coil, r("r1", "100")], [
          ["esp:16", "r1:1"],
          ["r1:2", "k1:COIL1"],
          ["k1:COIL2", "esp:GND.1"],
        ]),
      ),
    ).toEqual(["relay-missing-flyback@16"]);
  });

  it("accepts a reverse-biased 1N4007 and rejects a missing, backwards or half-wired one", () => {
    expect(alertsOf([coil, diode], [...supply, ...clamp("k1:COIL1", "k1:COIL2")])).toEqual([]);
    const flagged = ["relay-missing-flyback@null"];
    expect(codes(alertsOf([coil], supply))).toEqual(flagged);
    expect(codes(alertsOf([coil, diode], [...supply, ...clamp("k1:COIL2", "k1:COIL1")]))).toEqual(flagged);
    expect(codes(alertsOf([coil, diode], [...supply, ["d1:K", "k1:COIL1"]]))).toEqual(flagged);
  });

  it("reads the polarity from the supply when the coil is wired the other way round", () => {
    const swapped: [string, string][] = [
      ["esp:5V", "k1:COIL2"],
      ["k1:COIL1", "q1:C"],
    ];
    expect(alertsOf([coil, diode], [...swapped, ...clamp("k1:COIL2", "k1:COIL1")])).toEqual([]);
    expect(alertsOf([coil, diode], [...swapped, ...clamp("k1:COIL1", "k1:COIL2")])).toHaveLength(1);
  });

  it("flags an opto module sold without its diode, and ignores an unwired coil", () => {
    const module = (flybackDiode: string): Part => ({ type: "cp-opto-relay", id: "m1", attrs: { flybackDiode } });
    expect(codes(alertsOf([module("none")], [["esp:16", "m1:IN"]]))).toEqual(["relay-missing-flyback@16"]);
    expect(alertsOf([module("1N4007")], [["esp:16", "m1:IN"]])).toEqual([]);
    expect(alertsOf([coil], [])).toEqual([]);
  });
});

describe("i2c-five-volt-pullup", () => {
  const screen: Part = { type: "wokwi-lcd1602", id: "lcd1", attrs: { pins: "i2c" } };
  const bus = (vcc: string): [string, string][] => [
    [vcc, "lcd1:VCC"],
    ["lcd1:SDA", "esp:21"],
    ["lcd1:SCL", "esp:22"],
  ];

  it("flags an LCD powered from 5 V, not one on 3.3 V", () => {
    expect(codes(alertsOf([screen], bus("esp:5V")))).toEqual(["i2c-five-volt-pullup@21"]);
    expect(alertsOf([screen], bus("esp:3V3"))).toEqual([]);
  });

  it("flags a pull-up resistor from GPIO 21 or 22 to 5 V only", () => {
    const pull = (gpio: number, rail: string) =>
      codes(alertsOf([r("r1")], [[`esp:${gpio}`, "r1:1"], ["r1:2", `esp:${rail}`]]));
    expect(pull(21, "5V")).toEqual(["i2c-five-volt-pullup@21"]);
    expect(pull(22, "5V")).toEqual(["i2c-five-volt-pullup@22"]);
    expect(pull(21, "3V3")).toEqual([]);
    expect(pull(4, "5V")).toEqual([]);
  });

  it("does not carry 5 V across a rail: a 3.3 V pull-up beside a 5 V divider is safe", () => {
    const wires: [string, string][] = [
      ["esp:21", "r1:1"],
      ["r1:2", "esp:3V3"],
      ["esp:3V3", "r2:1"],
      ["r2:2", "esp:5V"],
    ];
    expect(alertsOf([r("r1"), r("r2")], wires)).toEqual([]);
  });
});

describe("L298N wiring", () => {
  const driver: Part = { type: "cp-l298n", id: "m1" };
  it("needs a ground shared with the ESP32 once a control pin is wired", () => {
    const control: [string, string][] = [["esp:17", "m1:IN1"]];
    expect(alertsOf([driver], control)[0]).toMatchObject({
      code: "l298n-missing-common-gnd",
      severity: "danger",
      gpio: 17,
      partId: "m1",
    });
    expect(alertsOf([driver], [...control, ["m1:GND", "esp:GND.3"]])).toEqual([]);
    expect(alertsOf([driver], [])).toEqual([]);
    // A resistor to ground is not a common ground.
    expect(alertsOf([driver, r("r1")], [...control, ["m1:GND", "r1:1"], ["r1:2", "esp:GND.1"]])).toHaveLength(1);
  });

  it.each([0, 2, 12, 15])("flags a control pin on strapping GPIO %i", (gpio) => {
    const alerts = alertsOf([driver], [[`esp:${gpio}`, "m1:ENA"], ["m1:GND", "esp:GND.1"]]);
    expect(alerts).toEqual([expect.objectContaining({ code: "strapping-pin", severity: "danger", gpio })]);
  });
});

describe("traversal and copy", () => {
  it("terminates on resistor cycles, self loops and long chains", () => {
    const ring: [string, string][] = [
      ["esp:21", "r1:1"],
      ["r1:2", "r2:1"],
      ["r2:2", "r3:1"],
      ["r3:2", "r1:1"],
      ["r4:1", "r4:2"],
      ["r4:1", "r2:1"],
    ];
    expect(alertsOf([r("r1"), r("r2"), r("r3"), r("r4")], ring)).toEqual([]);
    const parts = Array.from({ length: 3000 }, (_, i) => r(`c${i}`, "1"));
    const chain = parts.slice(1).map((p, i): [string, string] => [`c${i}:2`, `${p.id}:1`]);
    const long = alertsOf(parts, [["esp:22", "c0:1"], ...chain, ["c2999:2", "esp:5V"]]);
    expect(codes(long)).toEqual(["i2c-five-volt-pullup@22"]);
  });

  it("writes every new alert in Thai with no Em Dash", () => {
    const alerts = [
      ...alertsOf([coil], [["esp:16", "k1:COIL1"]]),
      ...alertsOf([r("r1")], [["esp:21", "r1:1"], ["r1:2", "esp:5V"]]),
      ...alertsOf([{ type: "cp-l298n", id: "m1" }], [["esp:12", "m1:IN1"]]),
      ...checkLedcAttach(34),
    ];
    expect(alerts).toHaveLength(5);
    for (const a of alerts) expect(a.message).toMatch(/^[^\u2014]*\p{Script=Thai}[^\u2014]*$/u);
  });
});

describe("exportBenchDiagram({ tier: 2 })", () => {
  it("extends Tier 1 with the Tier 2 devices, passes the schema and raises no alert", () => {
    const diagram = CircuitDiagramSchema.parse(exportBenchDiagram({ tier: 2 }));
    const tier1 = exportBenchDiagram();
    expect(diagram.parts.slice(0, tier1.parts.length)).toEqual(tier1.parts);
    expect(diagram.parts.slice(tier1.parts.length).map((p) => p.type)).toEqual([
      "wokwi-potentiometer",
      "wokwi-photoresistor-sensor",
      "wokwi-lcd1602",
      "cp-opto-relay",
      "cp-l298n",
      "cp-dc-motor",
    ]);
    const wired = new Set(diagram.connections.map(([from]) => from).concat(diagram.connections.map(([, to]) => to)));
    for (const gpio of BENCH_TIER2_PINS) expect(wired).toContain(`esp:${gpio}`);
    expect(solveCircuit(diagram, new Map()).alerts).toEqual([]);
    expect(simulateBench([], { tier: 3 }).alerts).toEqual([]);
  });
});
