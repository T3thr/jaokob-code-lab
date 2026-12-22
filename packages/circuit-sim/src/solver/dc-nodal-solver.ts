import type { CircuitDiagram } from "@cp/curriculum-schema";
import {
  ESP32_DEVKITC_V4_PINOUT,
  LOGIC_HIGH_VOLTS,
  type LogicLevel,
  type PinMode,
} from "../hal/esp32-hal.ts";
import {
  alert,
  type CircuitAlert,
  i2cFiveVoltAlert,
  l298nGroundAlert,
  l298nStrappingAlert,
  MAX_GPIO_CURRENT_MA,
  relayFlybackAlert,
  SPI_FLASH_PINS,
  STRAPPING_PINS,
} from "./safety-guards.ts";

/** Modeled (E3) red/green/yellow LED drop; real parts sit between 1.8 and 2.2 V (hardware map §3.2). */
export const LED_FORWARD_VOLTS = 2.0;
const FIVE_VOLT_RAIL = 5.0;
const WOKWI_DEFAULT_RESISTOR_OHMS = 1000;

/** Ohm's law across the series resistor: I = (V_source − V_f) ÷ R, in mA; 0 below the LED threshold. */
export function ledCurrentMa(
  sourceVolts: number,
  resistanceOhms: number,
  forwardVolts = LED_FORWARD_VOLTS,
): number {
  if (sourceVolts <= forwardVolts) return 0;
  return ((sourceVolts - forwardVolts) / resistanceOhms) * 1000;
}

export interface LedBranch {
  ledId: string;
  /** GPIO (or null for a 3V3/5V rail) that feeds the anode through the resistors. */
  gpio: number | null;
  resistorIds: string[];
  resistanceOhms: number;
  sourceVolts: number;
  /** null when nothing limits the current (no series resistor). */
  currentMa: number | null;
  lit: boolean;
}

export interface SolveResult {
  branches: LedBranch[];
  alerts: CircuitAlert[];
}

/** Configured pins with the level each one reads right now (Esp32Hal.pins()). */
export type PinLevels = ReadonlyMap<number, { mode: PinMode; level: LogicLevel }>;

const boardGpio = new Map(
  ESP32_DEVKITC_V4_PINOUT.filter((p) => p.gpio !== null).map((p) => [p.wokwiPin, p.gpio as number]),
);

/** Wokwi stores ohms as a plain decimal string; "1k", "-220" or "abc" is rejected instead of solved. */
function parseOhms(value: string | undefined): number | null {
  if (value === undefined) return WOKWI_DEFAULT_RESISTOR_OHMS;
  return /^\d+(?:\.\d+)?$/.test(value.trim()) ? Number(value) : null;
}

/** Rails that break boot when wired to a strapping pin (hardware map §3.4). */
const STRAPPING_RAIL_HAZARDS: readonly {
  gpio: number;
  rail: "GND" | "3V3";
  severity: CircuitAlert["severity"];
  message: string;
}[] = [
  {
    gpio: 12,
    rail: "3V3",
    severity: "danger",
    message:
      "GPIO 12 ถูกดึงขึ้น 3V3 ตอนรีเซ็ต ชิปจะตั้งแรงดัน Flash เป็น 1.8 V แล้วบูตไม่ขึ้น (flash read err) ให้ย้ายวงจรไปขาอื่น",
  },
  {
    gpio: 0,
    rail: "GND",
    severity: "danger",
    message: "GPIO 0 ถูกดึงลง GND ตอนรีเซ็ต บอร์ดจะเข้าโหมดดาวน์โหลดแทนการรันโปรแกรม",
  },
  {
    gpio: 2,
    rail: "3V3",
    severity: "caution",
    message: "GPIO 2 ถูกดึงขึ้น 3V3 ตอนรีเซ็ต จะแฟลชเฟิร์มแวร์ผ่าน USB ไม่ผ่าน",
  },
  {
    gpio: 15,
    rail: "GND",
    severity: "caution",
    message: "GPIO 15 ถูกดึงลง GND ตอนรีเซ็ต ข้อความ Boot Log บน UART0 จะหายไป",
  },
];

/** Resolves an "esp:<pin>" endpoint name to a GPIO, a supply rail or nothing. */
function boardTerminal(pin: string): { gpio: number } | { rail: "GND" | "3V3" | "5V" } | null {
  if (pin === "GND" || pin.startsWith("GND.")) return { rail: "GND" };
  if (pin === "3V3" || pin === "5V") return { rail: pin };
  const gpio = boardGpio.get(pin);
  return gpio === undefined ? null : { gpio };
}

/**
 * DC nodal analysis and wiring guards for the bench: wires and closed switches merge endpoints into nodes, resistors
 * join nodes in series, and each LED branch is solved from its anode node back to a driven source.
 * `pressed` lists pushbutton part ids that are currently held down.
 */
export function solveCircuit(
  diagram: CircuitDiagram,
  pins: PinLevels,
  pressed: ReadonlySet<string> = new Set(),
): SolveResult {
  const boards = new Set(
    diagram.parts.filter((p) => p.type === "board-esp32-devkit-c-v4").map((p) => p.id),
  );
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let root = x;
    while (parent.has(root) && parent.get(root) !== root) root = parent.get(root) as string;
    parent.set(x, root);
    return root;
  };
  const union = (a: string, b: string) => parent.set(find(a), find(b));

  for (const [from, to] of diagram.connections) union(from, to);
  for (const part of diagram.parts) {
    if (part.type !== "wokwi-pushbutton") continue;
    union(`${part.id}:1.l`, `${part.id}:1.r`);
    union(`${part.id}:2.l`, `${part.id}:2.r`);
    if (pressed.has(part.id)) union(`${part.id}:1.l`, `${part.id}:2.l`);
  }

  interface Node {
    gpios: Set<number>;
    rails: Set<"GND" | "3V3" | "5V">;
    resistors: { id: string; other: string; ohms: number }[];
    /** Nodes joined through a sensor's internal divider; they define a level but feed no LED branch. */
    dividers: string[];
  }
  const nodes = new Map<string, Node>();
  const node = (endpoint: string): Node => {
    const key = find(endpoint);
    let n = nodes.get(key);
    if (!n) {
      n = { gpios: new Set(), rails: new Set(), resistors: [], dividers: [] };
      nodes.set(key, n);
    }
    return n;
  };
  const gpioKeys = new Map<number, string>();
  const endpoints = new Set<string>();
  for (const [from, to] of diagram.connections) endpoints.add(from).add(to);
  for (const endpoint of endpoints) {
    const [partId = "", pinName = ""] = endpoint.split(":");
    if (!boards.has(partId)) continue;
    const terminal = boardTerminal(pinName);
    if (terminal && "gpio" in terminal) {
      node(endpoint).gpios.add(terminal.gpio);
      gpioKeys.set(terminal.gpio, find(endpoint));
    } else if (terminal) node(endpoint).rails.add(terminal.rail);
  }

  const alerts: CircuitAlert[] = [];
  for (const part of diagram.parts) {
    if (part.type !== "wokwi-resistor") continue;
    const ohms = parseOhms(part.attrs?.value);
    if (ohms === null) {
      // An unreadable value is left out of the circuit (open) rather than solved as NaN or negative current.
      alerts.push(
        alert(
          "invalid-resistance",
          "danger",
          null,
          `ตัวต้านทาน ${part.id} มีค่า "${part.attrs?.value}" ซึ่งไม่ใช่จำนวนโอห์มที่ใช้ได้ (ต้องเป็นตัวเลขไม่ติดลบ เช่น 220) จึงไม่นำมาคำนวณกระแส`,
          part.id,
        ),
      );
      continue;
    }
    const [a, b] = [`${part.id}:1`, `${part.id}:2`];
    node(a).resistors.push({ id: part.id, other: find(b), ohms });
    node(b).resistors.push({ id: part.id, other: find(a), ohms });
  }

  for (const part of diagram.parts) {
    const out =
      part.type === "wokwi-potentiometer"
        ? "SIG"
        : part.type === "wokwi-photoresistor-sensor"
          ? "AO"
          : null;
    if (!out) continue;
    const signal = find(`${part.id}:${out}`);
    for (const supply of ["VCC", "GND"]) {
      const rail = find(`${part.id}:${supply}`);
      node(signal).dividers.push(rail);
      node(rail).dividers.push(signal);
    }
  }

  type Source = { gpio: number | null; volts: number; worstVolts: number };
  const sourceOf = (n: Node): Source | null => {
    const [gpio] = n.gpios;
    if (gpio !== undefined) {
      const state = pins.get(gpio);
      const high = state?.mode === "OUTPUT" && state.level === "HIGH";
      return { gpio, volts: high ? LOGIC_HIGH_VOLTS : 0, worstVolts: LOGIC_HIGH_VOLTS };
    }
    if (n.rails.has("5V")) return { gpio: null, volts: FIVE_VOLT_RAIL, worstVolts: FIVE_VOLT_RAIL };
    if (n.rails.has("3V3"))
      return { gpio: null, volts: LOGIC_HIGH_VOLTS, worstVolts: LOGIC_HIGH_VOLTS };
    return null;
  };
  /** Follows series resistors from a node until `done` holds; null when the chain ends first. */
  const walk = (start: string, done: (n: Node) => boolean) => {
    let key = start;
    const seen = new Set([key]);
    const ids: string[] = [];
    let ohms = 0;
    while (!done(node(key))) {
      const step = node(key).resistors.find((r) => !seen.has(r.other));
      if (!step) return null;
      ids.push(step.id);
      ohms += step.ohms;
      key = step.other;
      seen.add(key);
    }
    return { key, ids, ohms };
  };
  /**
   * Every node joined to `start` by wires, resistors or a sensor divider. A rail holds its own voltage, so
   * the search records it but never crosses it; an LED below V_f does not conduct, so it stops there too.
   */
  const reach = (start: string): Node[] => {
    const seen = new Set([start]);
    for (const key of seen) {
      const n = node(key);
      if (n.rails.size > 0) continue;
      for (const r of n.resistors) seen.add(r.other);
      for (const other of n.dividers) seen.add(other);
    }
    return [...seen].map(node);
  };

  const branches: LedBranch[] = [];
  // Worst-case draw per driver: the 20 mA budget is per GPIO, not per LED.
  const feeds = new Map<
    string,
    { gpio: number | null; leds: { id: string; ohms: number; ma: number }[] }
  >();
  for (const led of diagram.parts.filter((p) => p.type === "wokwi-led")) {
    // Series resistors count on both sides: source → R… → A and C → R… → GND.
    const ground = walk(find(`${led.id}:C`), (n) => n.rails.has("GND"));
    const feed = walk(find(`${led.id}:A`), (n) => sourceOf(n) !== null);
    if (!ground || !feed) continue;
    const source = sourceOf(node(feed.key)) as Source;
    const ohms = feed.ohms + ground.ohms;
    const resistorIds = [...feed.ids.reverse(), ...ground.ids];
    const label = led.id.toUpperCase();
    const where = source.gpio === null ? "ไฟเลี้ยงโดยตรง" : `GPIO ${source.gpio}`;
    if (ohms === 0) {
      alerts.push(
        alert(
          "missing-series-resistor",
          "danger",
          source.gpio,
          `${label} ต่อกับ ${where} โดยไม่มีตัวต้านทานจำกัดกระแส กระแสจะพุ่งเกิน ${MAX_GPIO_CURRENT_MA} mA จนขาพินหรือ LED เสียหาย ให้ใส่ตัวต้านทาน 220 Ω ถึง 330 Ω อนุกรม`,
          led.id,
        ),
      );
      branches.push({
        ledId: led.id,
        gpio: source.gpio,
        resistorIds,
        resistanceOhms: 0,
        sourceVolts: source.volts,
        currentMa: source.volts > LED_FORWARD_VOLTS ? null : 0,
        lit: source.volts > LED_FORWARD_VOLTS,
      });
      continue;
    }
    const feedKey = source.gpio === null ? `rail:${led.id}` : `gpio:${source.gpio}`;
    const group = feeds.get(feedKey) ?? { gpio: source.gpio, leds: [] };
    group.leds.push({ id: led.id, ohms, ma: ledCurrentMa(source.worstVolts, ohms) });
    feeds.set(feedKey, group);
    const currentMa = ledCurrentMa(source.volts, ohms);
    branches.push({
      ledId: led.id,
      gpio: source.gpio,
      resistorIds,
      resistanceOhms: ohms,
      sourceVolts: source.volts,
      currentMa,
      lit: currentMa > 0,
    });
  }
  for (const { gpio, leds } of feeds.values()) {
    const total = leds.reduce((sum, l) => sum + l.ma, 0);
    if (total <= MAX_GPIO_CURRENT_MA) continue;
    const [only] = leds;
    alerts.push(
      leds.length === 1 && only
        ? alert(
            "over-current",
            "danger",
            gpio,
            `${only.id.toUpperCase()} ผ่าน ${only.ohms} Ω จะกินกระแส ${total.toFixed(2)} mA เกิน ${MAX_GPIO_CURRENT_MA} mA ต่อขา ให้เพิ่มค่าตัวต้านทาน`,
            only.id,
          )
        : alert(
            "over-current",
            "danger",
            gpio,
            `${leds.map((l) => l.id.toUpperCase()).join(", ")} ต่อกับ GPIO ${gpio} รวมกันกินกระแส ${total.toFixed(2)} mA เกิน ${MAX_GPIO_CURRENT_MA} mA ต่อขา ให้เพิ่มค่าตัวต้านทานหรือแยกไปคนละขา`,
          ),
    );
  }

  for (const n of nodes.values()) {
    for (const gpio of n.gpios) {
      if (n.rails.has("5V")) {
        alerts.push(
          alert(
            "five-volt-on-gpio",
            "danger",
            gpio,
            `ขา 5V ต่อเข้ากับ GPIO ${gpio} โดยตรง ขา ESP32 ทนแรงดันได้แค่ 3.3 V จึงเสียหายถาวรได้`,
          ),
        );
      }
      if (SPI_FLASH_PINS.includes(gpio)) {
        alerts.push(
          alert(
            "spi-flash-pin",
            "danger",
            gpio,
            `มีสายต่อเข้า GPIO ${gpio} ซึ่งเป็นขา SPI Flash ภายในโมดูล ให้ถอดออก`,
          ),
        );
      }
    }
  }
  // Strapping pins are latched at reset, before setup() runs, so the wiring alone decides the hazard.
  for (const hazard of STRAPPING_RAIL_HAZARDS) {
    const key = gpioKeys.get(hazard.gpio);
    if (key !== undefined && reach(key).some((n) => n.rails.has(hazard.rail))) {
      alerts.push(alert("strapping-pin", hazard.severity, hazard.gpio, hazard.message));
    }
  }
  // A plain INPUT is defined only through a conductive path to a rail or an OUTPUT pin; an open-ended resistor is not one.
  for (const [gpio, { mode }] of pins) {
    if (mode !== "INPUT") continue;
    const key = gpioKeys.get(gpio);
    const driven =
      key !== undefined &&
      reach(key).some(
        (n) =>
          n.rails.size > 0 ||
          [...n.gpios].some((g) => g !== gpio && pins.get(g)?.mode === "OUTPUT"),
      );
    if (!driven) {
      alerts.push(
        alert(
          "floating-input",
          "caution",
          gpio,
          `GPIO ${gpio} ตั้งเป็น INPUT แต่ไม่มีอะไรกำหนดระดับแรงดัน (Floating) ค่าที่อ่านจะสุ่มไปมา ให้ใช้ INPUT_PULLUP หรือตัวต้านทานภายนอก`,
        ),
      );
    }
  }
  alerts.push(...tier2Alerts(diagram, { endpoints, find, node, reach, gpioKeys }));
  return { branches, alerts };
}

/** The solved wiring graph the Tier 2 guards read. */
interface Wiring {
  /** Every endpoint a connection names. */
  endpoints: ReadonlySet<string>;
  find: (endpoint: string) => string;
  node: (endpoint: string) => { gpios: ReadonlySet<number>; rails: ReadonlySet<string> };
  reach: (key: string) => { gpios: ReadonlySet<number>; rails: ReadonlySet<string> }[];
  gpioKeys: ReadonlyMap<number, string>;
}

const I2C_PINS = [21, 22] as const;
const L298N_CONTROLS = ["IN1", "IN2", "IN3", "IN4", "ENA", "ENB"] as const;

/** Relay flyback, 5 V on the I2C bus, and L298N ground and strapping guards (DR-W6-002). */
function tier2Alerts(diagram: CircuitDiagram, wiring: Wiring): CircuitAlert[] {
  const { endpoints, find, node, reach, gpioKeys } = wiring;
  const alerts: CircuitAlert[] = [];
  const ofType = (type: CircuitDiagram["parts"][number]["type"]) =>
    diagram.parts.filter((part) => part.type === type);
  /** First GPIO that drives an endpoint through wires or resistors. */
  const gpioAt = (endpoint: string): number | null =>
    endpoints.has(endpoint)
      ? (reach(find(endpoint)).flatMap((n) => [...n.gpios])[0] ?? null)
      : null;

  for (const relay of ofType("wokwi-ks2e-m-dc5")) {
    const [coil1, coil2] = [`${relay.id}:COIL1`, `${relay.id}:COIL2`];
    if (!endpoints.has(coil1) && !endpoints.has(coil2)) continue;
    const gpio = gpioAt(coil1) ?? gpioAt(coil2);
    // COIL1 is the positive side unless the supplies say the coil is wired the other way round.
    const positive = (endpoint: string) => {
      const { rails } = node(endpoint);
      return rails.has("5V") || rails.has("3V3");
    };
    const swapped = !positive(coil1) && (positive(coil2) || node(coil1).rails.has("GND"));
    const [plus, minus] = swapped ? [coil2, coil1] : [coil1, coil2];
    // Reverse-biased: the cathode (K, or C as Wokwi names it) sits on the positive side of the coil.
    const clamped = ofType("cp-diode-1n4007").some(
      ({ id }) =>
        find(`${id}:A`) === find(minus) &&
        [`${id}:K`, `${id}:C`].some((cathode) => find(cathode) === find(plus)),
    );
    if (gpio !== null || !clamped) alerts.push(relayFlybackAlert(gpio, relay.id));
  }
  for (const relay of ofType("cp-opto-relay")) {
    if (relay.attrs?.flybackDiode === "none")
      alerts.push(relayFlybackAlert(gpioAt(`${relay.id}:IN`), relay.id));
  }

  for (const lcd of [...ofType("wokwi-lcd1602"), ...ofType("wokwi-lcd2004")]) {
    if (!node(`${lcd.id}:VCC`).rails.has("5V")) continue;
    const gpio = I2C_PINS.find((pin) =>
      ["SDA", "SCL"].some((line) => node(`${lcd.id}:${line}`).gpios.has(pin)),
    );
    if (gpio !== undefined) alerts.push(i2cFiveVoltAlert(gpio, lcd.id));
  }
  for (const gpio of I2C_PINS) {
    const key = gpioKeys.get(gpio);
    // A direct 5 V wire is already five-volt-on-gpio; this one is the pull-up resistor.
    if (key === undefined || node(key).rails.has("5V")) continue;
    if (reach(key).some((n) => n.rails.has("5V"))) alerts.push(i2cFiveVoltAlert(gpio));
  }

  for (const driver of ofType("cp-l298n")) {
    const controls = [
      ...new Set(
        L298N_CONTROLS.map((name) => gpioAt(`${driver.id}:${name}`)).filter((g) => g !== null),
      ),
    ];
    if (controls.length && !node(`${driver.id}:GND`).rails.has("GND"))
      alerts.push(l298nGroundAlert(controls[0] ?? null, driver.id));
    for (const gpio of controls)
      if (STRAPPING_PINS.includes(gpio)) alerts.push(l298nStrappingAlert(gpio, driver.id));
  }
  return alerts;
}
