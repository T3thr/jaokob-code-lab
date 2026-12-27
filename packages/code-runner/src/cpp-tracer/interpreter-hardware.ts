import { NU_A0_GPIO, NU_COMPAT, NU_PWM, STRICT_REJECT } from "../core/nu-compat.ts";
import type {
  ArduinoPinMode,
  HardwareEvent,
  InterruptMode,
  LogicLevel,
  PinEvent,
  RunGuard,
  RunResult,
  StepNarration,
} from "../core/port.ts";
import type { Expr, FunctionDef, LcdDevice, Program } from "./ast.ts";
import { VOID_PTR } from "./builtins.ts";
import {
  ADC2_PINS,
  ADC_PINS,
  type At,
  INPUT_ONLY_PINS,
  INTERRUPT_MODES,
  type MachineOptions,
  PIN_MODES,
  SPI_FLASH_PINS,
  toBytes,
  triggers,
} from "./interpreter-helpers.ts";
import { decodeBytes, makeSlot, type Slot, type Value, VOID } from "./memory.ts";
import { type NetHost, VirtualNetwork } from "./network.ts";
import { arduinoPrint, formatPrintf, type StdinQueue } from "./stdio.ts";
import { convert, T, typeName, usualArithmetic } from "./types.ts";

export interface HardwareHost {
  program: Program;
  options: MachineOptions;
  result: RunResult;
  eval: (e: Expr) => Value;
  integer: (v: Value, at: At) => number;
  num: (v: Value, at: At, op: string) => Extract<Value, { k: "num" }>;
  decay: (v: Value) => Value;
  arithmetic: (
    op: string,
    a: Extract<Value, { k: "num" }>,
    b: Extract<Value, { k: "num" }>,
    at: At,
  ) => Value;
  cString: (v: Value | undefined, at: At, fn: string, limit?: number) => string;
  formatString: (v: Value | undefined, at: At) => string;
  emit: (bytes: string, at: At) => void;
  fail: (code: string, message: string, at: At, guard?: RunGuard | null) => never;
  warn: (code: string, message: string, at: At) => void;
  teach: (code: string, message: string, at: At) => void;
  narrate: (narration: StepNarration) => void;
  callUser: (fn: FunctionDef, args: Value[], at: At, entry?: "call" | "isr") => Value;
}

/** Arduino-ESP32 GPIO, PWM, ADC, ISR, Wire/I2C LCD, Serial and virtual network bridge. */
export class HardwareBridge {
  clockMs = 0;
  private readonly host: HardwareHost;
  private readonly pins = new Map<number, { mode: ArduinoPinMode; level: LogicLevel }>();
  private readonly pinEvents: PinEvent[];
  private nextPinEvent = 0;
  private readonly externalLevels = new Map<number, LogicLevel>();
  private readonly interrupts = new Map<number, { handler: FunctionDef; mode: InterruptMode }>();
  private readonly pendingInterrupts = new Set<number>();
  private inIsr = false;
  private serialBegun = false;
  private readonly serialIn: StdinQueue;
  private readonly ledc = new Map<number, number>();
  private readonly analogWritePins = new Set<number>();
  private readonly lcdsBegun = new Set<string>();
  private wireAddress: number | null = null;
  private readonly events: HardwareEvent[] = [];
  private readonly network: VirtualNetwork;
  private prngState = 1;

  constructor(host: HardwareHost) {
    this.host = host;
    this.serialIn = { text: toBytes(host.options.hardware.serialInput ?? ""), pos: 0 };
    this.network = new VirtualNetwork(
      host.options.hardware.blynkInputs ?? [],
      host.options.hardware.httpRequests ?? [],
    );
    this.pinEvents = [...(host.options.hardware.pinEvents ?? [])].sort((a, b) => a.atMs - b.atMs);
    for (const [pin, level] of Object.entries(host.options.hardware.pinLevels ?? {}))
      this.externalLevels.set(Number(pin), level);
  }

  registerObject(name: string, kind: string, ctorValues: Value[]): void {
    this.network.registerObject(name, kind, ctorValues);
  }

  callObjectMethod(objectName: string, objectKind: string, method: string, args: Value[], at: At): Value {
    return this.network.callMethod(objectName, objectKind, method, args, at, this.netHost());
  }

  stringMethod(slot: Slot, method: string, e: At): Value {
    const value = slot.str ?? "";
    if (method === "length") return { k: "num", type: T.uint, n: value.length };
    if (method === "toInt") return { k: "num", type: T.long, n: Math.trunc(Number.parseInt(value, 10) || 0) };
    if (method === "toFloat") return { k: "num", type: T.float, n: Math.fround(Number.parseFloat(value) || 0) };
    if (method === "c_str") {
      const bytes = toBytes(value);
      const buf = makeSlot({ kind: "array", of: T.char, length: bytes.length + 1 }, "c_str", true, true);
      buf.items?.forEach((cell, i) => {
        cell.n = convert(bytes.charCodeAt(i) || 0, T.char);
        cell.init = true;
      });
      return { k: "ptr", type: { kind: "pointer", to: T.char }, base: buf, index: 0 };
    }
    return this.host.fail("no-member", `'class String' has no member named '${method}'`, e);
  }

  finalizeResult(): void {
    if (this.events.length) this.host.result.hardwareEvents = this.events;
    if (this.network.events.length) this.host.result.networkEvents = this.network.events;
    this.host.result.pinTelemetry = [...this.pins]
      .sort(([a], [b]) => a - b)
      .map(([pin, { mode, level }]) => {
        const read = mode === "OUTPUT" ? level : this.inputLevel(pin, mode);
        return { pin, mode, level: read, state: mode === "INPUT_PULLUP" ? "INPUT_PULLUP" : read };
      });
  }

  /** Moves the virtual clock, stopping at every pinEvents edge on the way so attached ISRs run in order. */
  advance(ms: number): void {
    const target = this.clockMs + ms;
    for (;;) {
      const event = this.pinEvents[this.nextPinEvent];
      if (!event || !(event.atMs <= target)) break;
      this.nextPinEvent++;
      this.clockMs = Math.max(this.clockMs, event.atMs);
      const mode = this.pins.get(event.pin)?.mode ?? "INPUT";
      const before = this.inputLevel(event.pin, mode);
      this.externalLevels.set(event.pin, event.level);
      const interrupt = this.interrupts.get(event.pin);
      if (interrupt && mode !== "OUTPUT" && triggers(interrupt.mode, before, event.level)) {
        this.pendingInterrupts.add(event.pin);
        this.serviceInterrupts();
      }
    }
    this.clockMs = Math.max(this.clockMs, target);
  }

  callBuiltin(e: Extract<Expr, { kind: "call" }>): Value {
    const args = () => e.args.map((a) => this.host.eval(a));
    const int = (n: number): Value => ({ k: "num", type: T.int, n });
    const bool = (ok: boolean): Value => ({ k: "num", type: T.bool, n: Number(ok) });
    const number = (v: Value | undefined) => this.host.num(v ?? VOID, e, e.callee).n;
    const { host } = this;

    switch (e.callee) {
      case "randomSeed": {
        const [seedVal] = args();
        this.prngState = convert(number(seedVal), T.uint) >>> 0 || 1;
        return VOID;
      }
      case "random": {
        const vals = args();
        if (vals.length < 1 || vals.length > 2)
          return host.fail("argument-count", "random() takes 1 or 2 arguments (max) or (min, max)", e);
        const min = vals.length === 2 ? host.integer(vals[0] ?? VOID, e) : 0;
        const max = host.integer((vals.length === 2 ? vals[1] : vals[0]) ?? VOID, e);
        if (min >= max) return { k: "num", type: T.long, n: min };
        this.prngState = (Math.imul(this.prngState, 1664525) + 1013904223) >>> 0;
        return { k: "num", type: T.long, n: min + (this.prngState % (max - min)) };
      }
      case "String": {
        const [v] = args();
        if (!v || v.k === "void") return { k: "strval", type: T.arduinoString, value: "" };
        if (v.k === "strval") return v;
        if (v.k === "num") {
          const text = v.type.kind === "float" ? String(Number.parseFloat(v.n.toPrecision(6))) : String(v.n);
          return { k: "strval", type: T.arduinoString, value: text };
        }
        return { k: "strval", type: T.arduinoString, value: decodeBytes(host.cString(v, e, "String")) };
      }
      case "pinMode": {
        const [pinValue, modeValue] = args();
        const pin = this.pin(pinValue, e);
        const mode =
          PIN_MODES[host.integer(modeValue ?? VOID, e)] ??
          host.fail("pin-mode", "unsupported pin mode (use INPUT, OUTPUT or INPUT_PULLUP)", e);
        host.narrate({
          actorFrom: "cpu",
          actorTo: "gpio",
          busKind: "gpio",
          op: "gpio-mode",
          packetLabel: `GPIO${pin}:${mode}`,
        });
        const latched = this.siliconMode(pin, mode, e);
        if (latched) this.pins.set(pin, { mode: latched, level: "LOW" });
        this.analogWritePins.delete(pin);
        host.result.pinCommands.push({
          op: "pinMode",
          pin,
          mode,
          atMs: this.clockMs,
          step: host.result.steps.length - 1,
        });
        return VOID;
      }
      case "digitalWrite": {
        const [pinValue, levelValue] = args();
        const pin = this.pin(pinValue, e);
        const level: LogicLevel = host.integer(levelValue ?? VOID, e) ? "HIGH" : "LOW";
        host.narrate({
          actorFrom: "cpu",
          actorTo: "gpio",
          busKind: "gpio",
          op: "gpio-write",
          packetLabel: `GPIO${pin}:${level}`,
        });
        const state = this.pins.get(pin);
        if (state?.mode !== "OUTPUT" && this.siliconMode(pin, "OUTPUT", e) === "OUTPUT") {
          host.warn(
            "pin-not-output",
            `digitalWrite(${pin}, ...) before pinMode(${pin}, OUTPUT): the pin does not drive a load on the real board`,
            e,
          );
        }
        if (!SPI_FLASH_PINS.includes(pin))
          this.pins.set(pin, { mode: state?.mode ?? "INPUT", level });
        host.result.pinCommands.push({
          op: "digitalWrite",
          pin,
          level,
          atMs: this.clockMs,
          step: host.result.steps.length - 1,
        });
        return VOID;
      }
      case "digitalRead": {
        const pin = this.pin(args()[0], e);
        host.narrate({
          actorFrom: "gpio",
          actorTo: "cpu",
          busKind: "gpio",
          op: "gpio-read",
          packetLabel: `GPIO${pin}`,
        });
        if (!this.siliconMode(pin, "INPUT", e)) return int(0);
        const state = this.pins.get(pin);
        if (!state) host.warn("pin-mode-missing", `digitalRead(${pin}) before pinMode(${pin}, ...)`, e);
        const mode = state?.mode ?? "INPUT";
        if (!state) this.pins.set(pin, { mode, level: "LOW" });
        if (mode === "INPUT" && this.externalLevels.get(pin) === undefined) {
          host.warn(
            "floating-input",
            `GPIO ${pin} is a floating INPUT: nothing drives it, so real reads are random (use INPUT_PULLUP or an external resistor)`,
            e,
          );
        }
        return int(
          mode === "OUTPUT"
            ? Number(state?.level === "HIGH")
            : Number(this.inputLevel(pin, mode) === "HIGH"),
        );
      }
      case "delay": {
        const ms = host.integer(args()[0] ?? VOID, e);
        this.advance(convert(ms, T.ulong));
        return VOID;
      }
      case "millis":
        return {
          k: "num",
          type: T.ulong,
          n: convert((host.options.hardware.startMillis ?? 0) + this.clockMs, T.ulong),
        };
      case "Serial.begin":
        args();
        this.serialBegun = true;
        host.narrate({ actorFrom: "cpu", actorTo: "serial", busKind: "uart", op: "serial-io", packetLabel: "Serial.begin" });
        return VOID;
      case "Serial.print":
      case "Serial.println":
      case "Serial.printf": {
        const values = args();
        host.narrate({ actorFrom: "cpu", actorTo: "serial", busKind: "uart", op: "serial-io", packetLabel: e.callee });
        let text: string;
        if (e.callee === "Serial.printf") {
          const [fmt, ...rest] = values;
          text = formatPrintf(
            host.formatString(fmt, e),
            rest,
            (code, message) => host.warn(code, message, e),
            (ptr, limit) => host.cString(ptr, e, e.callee, limit),
          );
        } else {
          const option = values[1]?.k === "num" ? values[1].n : undefined;
          text = values[0]
            ? arduinoPrint(
                values[0],
                option,
                (code, message) => host.warn(code, message, e),
                (ptr) => host.cString(ptr, e, e.callee),
              )
            : "";
          if (e.callee === "Serial.println") text += "\r\n";
        }
        if (!this.serialBegun) {
          host.warn("serial-not-begun", "Serial used before Serial.begin(): the real board drops this output", e);
          return { k: "num", type: T.uint, n: 0 };
        }
        host.emit(text, e);
        return { k: "num", type: T.uint, n: text.length };
      }
      case "Serial.available":
      case "Serial.read": {
        host.narrate({ actorFrom: "serial", actorTo: "cpu", busKind: "uart", op: "serial-io", packetLabel: e.callee });
        const q = this.serialIn;
        if (!this.serialBegun)
          host.warn("serial-not-begun", "Serial used before Serial.begin(): the real board receives nothing", e);
        if (e.callee === "Serial.available")
          return int(this.serialBegun ? q.text.length - q.pos : 0);
        return int(this.serialBegun && q.pos < q.text.length ? q.text.charCodeAt(q.pos++) : -1);
      }
      case "ledcAttach": {
        const [pinValue, freqValue, bitsValue] = args();
        const pin = this.pin(pinValue, e);
        const frequency = host.integer(freqValue ?? VOID, e);
        const resolutionBits = host.integer(bitsValue ?? VOID, e);
        host.narrate({ actorFrom: "cpu", actorTo: "pwm", busKind: "pwm", op: "pwm-write", packetLabel: `GPIO${pin}:attach` });
        return bool(this.attachPwm(pin, frequency, resolutionBits, e));
      }
      case "analogWrite": {
        if (!host.options.nuCompat) return host.fail("analog-write", STRICT_REJECT.analogWrite, e);
        const [pinValue, dutyValue] = args();
        const pin = this.pin(pinValue, e);
        const value = host.integer(dutyValue ?? VOID, e);
        host.narrate({ actorFrom: "cpu", actorTo: "pwm", busKind: "pwm", op: "pwm-write", packetLabel: `GPIO${pin}:${value}` });
        host.teach("nu-compat-analog-write", NU_COMPAT.analogWrite, e);
        const duty = Math.min(NU_PWM.maxDuty, Math.max(0, value));
        if (duty !== value)
          host.warn("nu-compat-pwm-range", `analogWrite(${pin}, ${value}) is outside 0 to ${NU_PWM.maxDuty}, so the duty is clamped to ${duty}`, e);
        if (!this.analogWritePins.has(pin)) {
          if (!this.attachPwm(pin, NU_PWM.frequency, NU_PWM.resolutionBits, e)) return VOID;
          this.analogWritePins.add(pin);
        }
        this.events.push({ device: "ledc", op: "write", pin, duty, ...this.when() });
        return VOID;
      }
      case "ledcWrite": {
        const [pinValue, dutyValue] = args();
        const pin = this.pin(pinValue, e);
        const duty = convert(host.integer(dutyValue ?? VOID, e), T.uint);
        host.narrate({ actorFrom: "cpu", actorTo: "pwm", busKind: "pwm", op: "pwm-write", packetLabel: `GPIO${pin}:${duty}` });
        const bits = this.ledc.get(pin);
        if (bits === undefined) {
          host.warn("ledc-not-attached", `ledcWrite(${pin}, ...) before ledcAttach(${pin}, frequency, resolution): core 3.x returns false and the pin stays idle`, e);
          return bool(false);
        }
        if (duty > 2 ** bits)
          host.warn("ledc-duty", `duty ${duty} is above ${2 ** bits}, the full scale of ${bits}-bit PWM`, e);
        this.events.push({ device: "ledc", op: "write", pin, duty, ...this.when() });
        return bool(true);
      }
      case "analogRead": {
        const pin = this.pin(args()[0], e);
        const u16 = (n: number): Value => ({ k: "num", type: T.uint16, n });
        host.narrate({ actorFrom: "adc", actorTo: "cpu", busKind: "adc", op: "adc-read", packetLabel: `GPIO${pin}` });
        this.events.push({ device: "adc", op: "read", pin, ...this.when() });
        if (this.network.wifiActive && ADC2_PINS.includes(pin)) {
          host.warn("adc2-wifi-conflict", `analogRead() on GPIO ${pin} (ADC2) conflicts with active Wi-Fi radio: move the sensor to ADC1 (GPIO 32 to 39, e.g. GPIO 34)`, e);
          return u16(0);
        }
        if (!ADC_PINS.includes(pin)) {
          host.warn("not-adc-pin", `GPIO ${pin} has no ADC channel, so analogRead returns 0 (use ADC1 on GPIO 32 to 39, e.g. GPIO 34)`, e);
          return u16(0);
        }
        const nuA0 = host.options.nuCompat && pin === NU_A0_GPIO;
        if (nuA0) host.teach("nu-compat-adc10", NU_COMPAT.adc10, e);
        const raw = host.options.hardware.analogLevels?.[pin];
        if (raw === undefined) {
          host.warn("floating-adc", `nothing drives GPIO ${pin}: a floating ADC pin reads noise on the real board (the tracer returns 0)`, e);
          return u16(0);
        }
        const level = Number.isFinite(raw) ? Math.min(4095, Math.max(0, Math.round(raw))) : 0;
        return u16(nuA0 ? Math.round((level * 1023) / 4095) : level);
      }
      case "map": {
        const [x, inMin, inMax, outMin, outMax] = args().map(
          (v): Extract<Value, { k: "num" }> => ({ k: "num", type: T.long, n: convert(number(v), T.long) }),
        );
        if (!x || !inMin || !inMax || !outMin || !outMax)
          return host.fail("argument-count", "map() takes 5 arguments", e);
        const run = host.arithmetic("-", inMax, inMin, e) as Extract<Value, { k: "num" }>;
        if (run.n === 0) {
          host.warn("map-range", "map() input range is empty (in_min == in_max), so it returns -1", e);
          return { k: "num", type: T.long, n: -1 };
        }
        const rise = host.arithmetic("-", outMax, outMin, e) as Extract<Value, { k: "num" }>;
        const delta = host.arithmetic("-", x, inMin, e) as Extract<Value, { k: "num" }>;
        const scaled = host.arithmetic("*", delta, rise, e) as Extract<Value, { k: "num" }>;
        return host.arithmetic("+", host.arithmetic("/", scaled, run, e) as Extract<Value, { k: "num" }>, outMin, e);
      }
      case "constrain": {
        const [x, low, high] = args().map((v) => host.num(v, e, "constrain"));
        if (!x || !low || !high)
          return host.fail("argument-count", "constrain() takes 3 arguments", e);
        const type = usualArithmetic(usualArithmetic(x.type, low.type), high.type);
        const pick = x.n < low.n ? low : x.n > high.n ? high : x;
        return { k: "num", type, n: convert(pick.n, type) };
      }
      case "digitalPinToInterrupt":
        return int(this.pin(args()[0], e));
      case "attachInterrupt": {
        const [pinValue, handlerValue, modeValue] = args();
        const pin = this.pin(pinValue, e);
        const handler = host.decay(handlerValue ?? VOID);
        if (handler.k !== "ptr" || handler.base?.type.kind !== "fn")
          return host.fail("interrupt-handler", "attachInterrupt needs a function as its handler, e.g. attachInterrupt(digitalPinToInterrupt(4), onPress, FALLING)", e);
        const isr = handler.base.type;
        if (isr.ret.kind !== "void" || isr.params.length > 0)
          return host.fail("interrupt-handler", `an interrupt handler must be 'void ${handler.base.label}(void)': the core calls it with no arguments and drops any result (this one is '${typeName(isr)}')`, e);
        const mode =
          INTERRUPT_MODES[host.integer(modeValue ?? VOID, e)] ??
          host.fail("interrupt-mode", "the interrupt mode must be RISING, FALLING, CHANGE, ONLOW or ONHIGH", e);
        this.interrupts.set(pin, {
          handler: host.program.functions.get(handler.base.label) as FunctionDef,
          mode,
        });
        host.narrate({ actorFrom: "cpu", actorTo: "gpio", busKind: "gpio", op: "gpio-mode", packetLabel: `GPIO${pin}:irq` });
        this.events.push({ device: "interrupt", op: "attach", pin, handler: handler.base.label, mode, ...this.when() });
        return VOID;
      }
      case "Wire.begin":
        args();
        host.narrate({ actorFrom: "cpu", actorTo: "i2c", busKind: "i2c", op: "i2c-tx", packetLabel: "Wire.begin" });
        this.events.push({ device: "wire", op: "begin", ...this.when() });
        return bool(true);
      case "Wire.beginTransmission": {
        const address = host.integer(args()[0] ?? VOID, e);
        this.wireAddress = address;
        host.narrate({ actorFrom: "cpu", actorTo: "i2c", busKind: "i2c", op: "i2c-tx", packetLabel: `0x${address.toString(16)}` });
        this.events.push({ device: "wire", op: "beginTransmission", address, ...this.when() });
        return VOID;
      }
      case "Wire.write": {
        if (this.wireAddress === null)
          host.warn("wire-no-transmission", "Wire.write() outside Wire.beginTransmission(...) ... Wire.endTransmission()", e);
        const value = host.integer(args()[0] ?? VOID, e) & 0xff;
        host.narrate({ actorFrom: "cpu", actorTo: "i2c", busKind: "i2c", op: "i2c-tx", packetLabel: "Wire.write" });
        this.events.push({ device: "wire", op: "write", value, ...this.when() });
        return { k: "num", type: T.sizeT, n: 1 };
      }
      case "Wire.endTransmission": {
        args();
        const known = [...host.program.lcds.values()].some((lcd) => lcd.address === this.wireAddress);
        const status = known ? 0 : 2;
        this.wireAddress = null;
        host.narrate({ actorFrom: "cpu", actorTo: "i2c", busKind: "i2c", op: "i2c-tx", packetLabel: "Wire.end" });
        this.events.push({ device: "wire", op: "endTransmission", status, ...this.when() });
        return { k: "num", type: T.uint8, n: status };
      }
    }
    const [object = "", method = ""] = e.callee.split(".");
    const lcd = host.program.lcds.get(object);
    if (lcd) return this.lcdCall(e, object, method, lcd);
    const netVal = this.network.callGlobal(e.callee, e.args.map((a) => host.eval(a)), e, this.netHost());
    if (netVal !== undefined) return netVal;
    return host.fail("implicit-declaration", `implicit declaration of function '${e.callee}'`, e);
  }

  private netHost(): NetHost {
    return {
      clockMs: () => this.clockMs,
      stepIndex: () => Math.max(0, this.host.result.steps.length - 1),
      warn: (code, message, at) => this.host.warn(code, message, at),
      pushHardwareEvent: (event) => this.events.push(event),
      cStringOf: (v, at, fn) => decodeBytes(this.host.cString(v, at, fn)),
      integerOf: (v, at) => this.host.integer(v ?? VOID, at),
      numberOf: (v, at, fn) => this.host.num(v ?? VOID, at, fn).n,
      callByName: (name, args, at) => {
        const fn = this.host.program.functions.get(name);
        return fn?.body ? this.host.callUser(fn, args, at) : VOID;
      },
      callPointer: (v, args, at) => {
        if (v?.k !== "ptr" || !v.base) return;
        const fn = this.host.program.functions.get(v.base.label);
        if (fn?.body) this.host.callUser(fn, args, at);
      },
      driveDigitalPin: (pin, level) => {
        const state = this.pins.get(pin);
        this.pins.set(pin, { mode: state?.mode ?? "OUTPUT", level });
        const step = Math.max(0, this.host.result.steps.length - 1);
        this.host.result.pinCommands.push(
          { op: "pinMode", pin, mode: "OUTPUT", atMs: this.clockMs, step },
          { op: "digitalWrite", pin, level, atMs: this.clockMs, step },
        );
      },
      driveAnalogPin: (pin, duty10) => {
        this.attachPwm(pin, NU_PWM.frequency, NU_PWM.resolutionBits, { line: 0, col: 0 });
        this.events.push({ device: "ledc", op: "write", pin, duty: duty10, ...this.when() });
      },
      blynkHandler: (vpin) => {
        const name = this.host.program.blynkHandlers.get(vpin);
        return name ? this.host.program.functions.get(name) : undefined;
      },
      readBytesLen: (v) => {
        if (!v) return 0;
        if (v.k === "agg") return v.type.kind === "struct" || v.type.kind === "union" ? v.type.size : 0;
        if (v.k === "ptr" && v.base) {
          const t = v.base.type;
          return t.kind === "struct" || t.kind === "union" ? t.size : 0;
        }
        return 0;
      },
      makeTxInfo: () => {
        const slot = makeSlot({ kind: "array", of: T.uint8, length: 6 }, "tx_info", true, true);
        return { k: "ptr", type: VOID_PTR, base: slot, index: 0 };
      },
      narrate: (narration) => this.host.narrate(narration),
    };
  }

  private attachPwm(pin: number, frequency: number, resolutionBits: number, e: At): boolean {
    if (SPI_FLASH_PINS.includes(pin) || INPUT_ONLY_PINS.includes(pin)) {
      this.host.warn(
        "ledc-pin",
        `GPIO ${pin} has no output driver for PWM (${SPI_FLASH_PINS.includes(pin) ? "it is wired to the SPI flash" : "it is input-only"}); ledcAttach returns false`,
        e,
      );
      return false;
    }
    if (
      resolutionBits < 1 ||
      resolutionBits > 20 ||
      frequency <= 0 ||
      frequency * 2 ** resolutionBits > 80_000_000
    ) {
      this.host.warn(
        "ledc-config",
        `ledcAttach(${pin}, ${frequency}, ${resolutionBits}) cannot be configured: use 1 to 20 bits with frequency × 2^bits at most 80 MHz (e.g. 5000 Hz at 12 bits); it returns false`,
        e,
      );
      return false;
    }
    this.ledc.set(pin, resolutionBits);
    this.analogWritePins.delete(pin);
    this.events.push({ device: "ledc", op: "attach", pin, frequency, resolutionBits, ...this.when() });
    return true;
  }

  private when(): { atMs: number; step: number } {
    return { atMs: this.clockMs, step: this.host.result.steps.length - 1 };
  }

  private lcdCall(
    e: Extract<Expr, { kind: "call" }>,
    name: string,
    method: string,
    lcd: LcdDevice,
  ): Value {
    const values = e.args.map((a) => this.host.eval(a));
    const { address } = lcd;
    this.host.narrate({ actorFrom: "i2c", actorTo: "lcd", busKind: "i2c", op: "lcd-write", packetLabel: `lcd.${method}` });
    switch (method) {
      case "init":
      case "begin":
        this.lcdsBegun.add(name);
        this.events.push({ device: "lcd", op: method, address, ...this.when() });
        return VOID;
      case "backlight":
      case "clear":
        this.events.push({ device: "lcd", op: method, address, ...this.when() });
        return VOID;
      case "setCursor": {
        const [column = 0, row = 0] = values.map((v) => this.host.integer(v, e));
        if (column < 0 || column >= lcd.columns || row < 0 || row >= lcd.rows)
          this.host.warn("lcd-cursor", `setCursor(${column}, ${row}) is outside the ${lcd.columns}×${lcd.rows} display (columns 0 to ${lcd.columns - 1}, rows 0 to ${lcd.rows - 1})`, e);
        this.events.push({ device: "lcd", op: "setCursor", address, column, row, ...this.when() });
        return VOID;
      }
      case "print": {
        const option = values[1]?.k === "num" ? values[1].n : undefined;
        const text = values[0]
          ? arduinoPrint(
              values[0],
              option,
              (code, message) => this.host.warn(code, message, e),
              (ptr) => this.host.cString(ptr, e, `${name}.print`),
            )
          : "";
        if (!this.lcdsBegun.has(name))
          this.host.warn("lcd-not-initialized", `${name}.print() before ${name}.init() or ${name}.begin(): the real LCD shows nothing`, e);
        this.events.push({ device: "lcd", op: "print", address, text: decodeBytes(text), ...this.when() });
        return { k: "num", type: T.sizeT, n: text.length };
      }
    }
    return this.host.fail("no-member", `'class LiquidCrystal_I2C' has no member named '${method}'`, e);
  }

  private siliconMode(pin: number, mode: ArduinoPinMode, at: At): ArduinoPinMode | null {
    if (SPI_FLASH_PINS.includes(pin)) {
      this.host.warn("spi-flash-pin", `GPIO ${pin} is wired to the internal SPI flash: never use it (the real board hangs or resets); the tracer ignores this call`, at);
      return null;
    }
    if (INPUT_ONLY_PINS.includes(pin) && mode !== "INPUT") {
      this.host.warn("input-only-pin", `GPIO ${pin} is input-only with no output driver or pull-up: ${mode} has no effect, it stays a plain INPUT`, at);
      return "INPUT";
    }
    return mode;
  }

  private pin(v: Value | undefined, at: At): number {
    const pin = this.host.integer(v ?? VOID, at);
    if (pin < 0 || pin > 39)
      this.host.fail("pin-range", `GPIO ${pin} does not exist on the ESP32 (valid 0 to 39)`, at);
    return pin;
  }

  private serviceInterrupts(): void {
    if (this.inIsr) return;
    this.inIsr = true;
    try {
      for (const pin of this.pendingInterrupts) {
        this.pendingInterrupts.delete(pin);
        const handler = this.interrupts.get(pin)?.handler;
        if (handler) this.host.callUser(handler, [], handler, "isr");
      }
    } finally {
      this.inIsr = false;
    }
  }

  private inputLevel(pin: number, mode: ArduinoPinMode): LogicLevel {
    return this.externalLevels.get(pin) ?? (mode === "INPUT_PULLUP" ? "HIGH" : "LOW");
  }
}
