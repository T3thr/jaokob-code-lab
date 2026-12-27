// Deterministic offline virtual network & protocol simulator for Phase 3 IoT labs (FR-P3-NET-001).
// Zero real network calls, zero banned Tier A globals.
import type { BlynkInput, HttpRequestInput } from "@cp/curriculum-schema";
import type { HardwareEvent, NetworkEvent, NetworkProtocol, StepNarration } from "../core/port.ts";
import type { FunctionDef } from "./ast.ts";
import { type Value, VOID } from "./memory.ts";
import { T } from "./types.ts";

export interface NetHost {
  clockMs: () => number;
  stepIndex: () => number;
  warn: (code: string, message: string, at: { line: number; col: number }) => void;
  pushHardwareEvent: (event: HardwareEvent) => void;
  cStringOf: (v: Value | undefined, at: { line: number; col: number }, fn: string) => string;
  integerOf: (v: Value | undefined, at: { line: number; col: number }) => number;
  numberOf: (v: Value | undefined, at: { line: number; col: number }, fn: string) => number;
  callByName: (name: string, args: Value[], at: { line: number; col: number }) => Value;
  callPointer: (v: Value | undefined, args: Value[], at: { line: number; col: number }) => void;
  driveDigitalPin: (pin: number, level: "HIGH" | "LOW") => void;
  driveAnalogPin: (pin: number, duty10: number) => void;
  blynkHandler: (vpin: number) => FunctionDef | undefined;
  readBytesLen: (v: Value | undefined) => number;
  makeTxInfo: () => Value;
  narrate?: (narration: StepNarration) => void;
}

const WL_CONNECTED = 3;
const WL_DISCONNECTED = 6;
const ESP_OK = 0;
const ESP_NOW_SEND_SUCCESS = 0;
const THINGSPEAK_MIN_INTERVAL_MS = 15_000;
const BLYNK_FLOOD_WINDOW_MS = 100;
const BLYNK_MAX_WRITES_IN_WINDOW = 10;
const ESPNOW_MAX_PAYLOAD = 250;

const str = (value: string): Value => ({ k: "strval", type: T.arduinoString, value });
const intVal = (n: number): Value => ({ k: "num", type: T.int, n });
const boolVal = (ok: boolean): Value => ({ k: "num", type: T.bool, n: Number(ok) });

function textOf(v: Value | undefined, host: NetHost, at: { line: number; col: number }, fn: string): string {
  if (!v) return "";
  if (v.k === "strval") return v.value;
  if (v.k === "ptr" || v.k === "agg") return host.cStringOf(v, at, fn);
  if (v.k === "num") return String(v.n);
  return "";
}

export class VirtualNetwork {
  readonly events: NetworkEvent[] = [];
  wifiActive = false;
  wifiConnected = false;
  private wifiMode = 0;
  private readonly blynkInputs: BlynkInput[];
  private nextBlynk = 0;
  private readonly httpRequests: HttpRequestInput[];
  private nextHttp = 0;
  private readonly lastThingSpeakFields = new Map<number, string>();
  private lastThingSpeakAt = -Infinity;
  private readonly blynkLastPinWriteAt = new Map<number, number>();
  private readonly blynkRecentWrites: number[] = [];
  private readonly blynkParamStack: (number | string)[] = [];
  private readonly secureClients = new Set<string>();
  private readonly insecureClients = new Set<string>();
  private readonly mqttHost = new Map<string, { host: string; port: number; secure: boolean; connected: boolean }>();
  private readonly mqttClientOf = new Map<string, string>();
  private readonly httpUrl = new Map<string, string>();
  private readonly httpResponse = new Map<string, string>();
  private readonly serverRoutes = new Map<string, Map<string, string>>();
  private activeServerName = "";
  private readonly timers: { intervalMs: number; nextAt: number; callback: Value }[] = [];
  private sendCb: Value | undefined;
  private peerCount = 0;

  constructor(blynkInputs: readonly BlynkInput[] = [], httpRequests: readonly HttpRequestInput[] = []) {
    this.blynkInputs = [...blynkInputs].sort((a, b) => (a.atMs ?? 0) - (b.atMs ?? 0));
    this.httpRequests = [...httpRequests].sort((a, b) => (a.atMs ?? 0) - (b.atMs ?? 0));
  }

  private activateWifi(host: NetHost): void {
    if (this.wifiActive) return;
    this.wifiActive = true;
    host.pushHardwareEvent({
      device: "wifi",
      op: "active",
      active: true,
      atMs: host.clockMs(),
      step: host.stepIndex(),
    });
  }

  private emit(
    host: NetHost,
    protocol: NetworkProtocol,
    action: string,
    target: string,
    extra: Partial<Pick<NetworkEvent, "payload" | "field" | "status" | "secure" | "warningCode" | "bytes">> = {},
  ): void {
    this.events.push({
      atMs: host.clockMs(),
      step: host.stepIndex(),
      protocol,
      action,
      target,
      ...extra,
    });
    const inbound = action.startsWith("inbound-") || action.startsWith("req-") || action === "subscribe";
    const isWifi = protocol === "wifi";
    host.narrate?.({
      actorFrom: inbound ? "cloud" : isWifi ? "cpu" : "wifi",
      actorTo: inbound ? "wifi" : isWifi ? "wifi" : "cloud",
      busKind: isWifi ? "wifi" : "network",
      op: inbound ? "net-rx" : "net-tx",
      packetLabel: `${protocol}:${action}`,
    });
  }

  registerObject(name: string, kind: string, ctorValues: Value[]): void {
    if (kind === "WiFiClientSecure") this.secureClients.add(name);
    if (kind === "PubSubClient" && ctorValues[0] && ctorValues[0].k === "agg") {
      this.mqttClientOf.set(name, ctorValues[0].slot.label);
    }
    if (kind === "WebServer") this.serverRoutes.set(name, new Map());
  }

  /** Handles `WiFi.*`, `ThingSpeak.*`, `Blynk.*`, and `esp_now_*`. Returns undefined if not handled here. */
  callGlobal(
    callee: string,
    args: Value[],
    at: { line: number; col: number },
    host: NetHost,
  ): Value | undefined {
    switch (callee) {
      case "WiFi.mode":
        this.wifiMode = host.integerOf(args[0], at);
        this.emit(host, "wifi", "mode", this.wifiMode === 2 ? "AP" : "STA");
        return boolVal(true);
      case "WiFi.STA.begin":
        this.activateWifi(host);
        this.emit(host, "wifi", "sta-begin", "STA");
        return boolVal(true);
      case "WiFi.begin": {
        this.activateWifi(host);
        const ssid = textOf(args[0], host, at, callee);
        this.wifiConnected = true;
        this.emit(host, "wifi", "connect", ssid, { status: WL_CONNECTED });
        return intVal(WL_CONNECTED);
      }
      case "WiFi.status":
        return intVal(this.wifiConnected ? WL_CONNECTED : WL_DISCONNECTED);
      case "WiFi.localIP":
        return str("192.168.1.42");
      case "WiFi.macAddress":
        return str("24:6F:28:AA:BB:CC");

      case "ThingSpeak.begin":
        this.emit(host, "thingspeak", "begin", "api.thingspeak.com");
        return boolVal(true);
      case "ThingSpeak.setField": {
        const field = host.integerOf(args[0], at);
        const payload = textOf(args[1], host, at, callee);
        this.lastThingSpeakFields.set(field, payload);
        this.emit(host, "thingspeak", "setField", `field${field}`, { field, payload });
        return intVal(200);
      }
      case "ThingSpeak.writeField": {
        const ch = host.integerOf(args[0], at);
        const field = host.integerOf(args[1], at);
        const payload = textOf(args[2], host, at, callee);
        return this.thingSpeakWrite(host, at, `channel:${ch}`, field, payload);
      }
      case "ThingSpeak.writeFields": {
        const ch = host.integerOf(args[0], at);
        const entries = [...this.lastThingSpeakFields.entries()]
          .sort(([a], [b]) => a - b)
          .map(([f, v]) => `field${f}=${v}`)
          .join("&");
        this.lastThingSpeakFields.clear();
        return this.thingSpeakWrite(host, at, `channel:${ch}`, undefined, entries);
      }

      case "Blynk.begin": {
        this.activateWifi(host);
        this.wifiConnected = true;
        const ssid = textOf(args[1], host, at, callee);
        this.emit(host, "blynk", "begin", ssid || "blynk.cloud", { status: 200 });
        return VOID;
      }
      case "Blynk.virtualWrite": {
        const vpin = host.integerOf(args[0], at);
        const payload = textOf(args[1], host, at, callee);
        const now = host.clockMs();
        const prevPinAt = this.blynkLastPinWriteAt.get(vpin);
        this.blynkLastPinWriteAt.set(vpin, now);
        while (this.blynkRecentWrites.length && now - (this.blynkRecentWrites[0] ?? 0) >= BLYNK_FLOOD_WINDOW_MS)
          this.blynkRecentWrites.shift();
        this.blynkRecentWrites.push(now);
        let warningCode: string | undefined;
        if (
          (prevPinAt !== undefined && now - prevPinAt < BLYNK_FLOOD_WINDOW_MS) ||
          this.blynkRecentWrites.length > BLYNK_MAX_WRITES_IN_WINDOW
        ) {
          warningCode = "blynk-flood-rate-limit";
          host.warn(
            warningCode,
            `Blynk.virtualWrite(V${vpin}, ...) sent too fast (< ${BLYNK_FLOOD_WINDOW_MS} ms): use BlynkTimer instead of writing every loop()`,
            at,
          );
        }
        this.emit(host, "blynk", "virtualWrite", `V${vpin}`, {
          payload,
          ...(warningCode && { warningCode }),
        });
        return VOID;
      }
      case "Blynk.run": {
        const now = host.clockMs();
        while (this.nextBlynk < this.blynkInputs.length) {
          const input = this.blynkInputs[this.nextBlynk] as BlynkInput;
          if ((input.atMs ?? 0) > now) break;
          this.nextBlynk++;
          this.applyBlynkInput(input, host, at);
        }
        return VOID;
      }

      case "esp_now_init":
        this.activateWifi(host);
        this.emit(host, "espnow", "init", "2.4GHz", { status: ESP_OK });
        return intVal(ESP_OK);
      case "esp_now_register_send_cb":
        this.sendCb = args[0];
        this.emit(host, "espnow", "register-send-cb", "OnDataSent", { status: ESP_OK });
        return intVal(ESP_OK);
      case "esp_now_register_recv_cb":
        this.emit(host, "espnow", "register-recv-cb", "OnDataRecv", { status: ESP_OK });
        return intVal(ESP_OK);
      case "esp_now_add_peer":
        this.peerCount++;
        this.emit(host, "espnow", "add-peer", `peer#${this.peerCount}`, { status: ESP_OK });
        return intVal(ESP_OK);
      case "esp_now_send": {
        const bytes = args[2] ? host.integerOf(args[2], at) : host.readBytesLen(args[1]);
        let warningCode: string | undefined;
        let status = ESP_OK;
        if (bytes > ESPNOW_MAX_PAYLOAD) {
          warningCode = "espnow-payload-too-large";
          status = -1;
          host.warn(
            warningCode,
            `ESP-NOW payload is ${bytes} B, above the ${ESPNOW_MAX_PAYLOAD} B v1.0 frame limit`,
            at,
          );
        }
        this.emit(host, "espnow", "send", `peer#${this.peerCount || 1}`, {
          bytes,
          status,
          ...(warningCode && { warningCode }),
        });
        if (this.sendCb && status === ESP_OK) {
          host.callPointer(this.sendCb, [host.makeTxInfo(), intVal(ESP_NOW_SEND_SUCCESS)], at);
        }
        return intVal(status);
      }
      default:
        return undefined;
    }
  }

  private thingSpeakWrite(
    host: NetHost,
    at: { line: number; col: number },
    target: string,
    field: number | undefined,
    payload: string,
  ): Value {
    const now = host.clockMs();
    let warningCode: string | undefined;
    if (this.lastThingSpeakAt >= 0 && now - this.lastThingSpeakAt < THINGSPEAK_MIN_INTERVAL_MS) {
      warningCode = "thingspeak-rate-limit";
      host.warn(
        warningCode,
        `ThingSpeak free channels require at least 15000 ms between updates (delta ${now - this.lastThingSpeakAt} ms)`,
        at,
      );
    }
    this.lastThingSpeakAt = now;
    this.emit(host, "thingspeak", field === undefined ? "writeFields" : "writeField", target, {
      payload,
      status: 200,
      ...(field !== undefined && { field }),
      ...(warningCode && { warningCode }),
    });
    return intVal(200);
  }

  private applyBlynkInput(input: BlynkInput, host: NetHost, at: { line: number; col: number }): void {
    const payload = String(input.value);
    if (input.kind === "digital") {
      const level = Number(input.value) ? "HIGH" : "LOW";
      host.driveDigitalPin(input.pin, level);
      this.emit(host, "blynk", "inbound-digital", `GPIO${input.pin}`, { payload });
      return;
    }
    if (input.kind === "analog") {
      const duty = Math.min(1023, Math.max(0, Math.round(Number(input.value) || 0)));
      host.driveAnalogPin(input.pin, duty);
      this.emit(host, "blynk", "inbound-analog", `GPIO${input.pin}`, { payload: String(duty) });
      return;
    }
    this.emit(host, "blynk", "inbound-virtual", `V${input.pin}`, { payload });
    const handler = host.blynkHandler(input.pin);
    if (!handler) return;
    this.blynkParamStack.push(input.value);
    try {
      host.callByName(handler.name, [{ k: "num", type: { kind: "object", name: "BlynkParam" }, n: 0 }], at);
    } finally {
      this.blynkParamStack.pop();
    }
  }

  /** Handles methods on WiFiClient*, HTTPClient, WebServer, PubSubClient, BlynkTimer, BlynkParam. */
  callMethod(
    objectName: string,
    objectKind: string,
    method: string,
    args: Value[],
    at: { line: number; col: number },
    host: NetHost,
  ): Value {
    switch (objectKind) {
      case "WiFiClient":
        if (method === "connected") return boolVal(this.wifiConnected);
        return VOID;
      case "WiFiClientSecure":
        if (method === "setCACert") {
          this.insecureClients.delete(objectName);
          this.emit(host, "wifi", "tls-ca-cert", objectName, { secure: true });
          return VOID;
        }
        if (method === "setInsecure") {
          this.insecureClients.add(objectName);
          host.warn(
            "tls-insecure",
            `${objectName}.setInsecure() skips TLS certificate verification (vulnerable to MITM)`,
            at,
          );
          this.emit(host, "wifi", "tls-insecure", objectName, {
            secure: false,
            warningCode: "tls-insecure",
          });
          return VOID;
        }
        if (method === "connected") return boolVal(this.wifiConnected);
        return VOID;
      case "HTTPClient": {
        if (method === "begin") {
          const url = textOf(args[0], host, at, `${objectName}.begin`);
          this.httpUrl.set(objectName, url);
          this.emit(host, "http", "begin", url, { secure: url.startsWith("https://") });
          return boolVal(true);
        }
        if (method === "addHeader") return VOID;
        if (method === "GET" || method === "POST" || method === "PUT") {
          const url = this.httpUrl.get(objectName) ?? "";
          const payload = method === "GET" ? undefined : textOf(args[0], host, at, `${objectName}.${method}`);
          this.httpResponse.set(objectName, '{"ok":true}');
          this.emit(host, "http", method, url, {
            status: 200,
            secure: url.startsWith("https://"),
            ...(payload !== undefined && { payload }),
          });
          return intVal(200);
        }
        if (method === "getString") return str(this.httpResponse.get(objectName) ?? "");
        if (method === "end") return VOID;
        return VOID;
      }
      case "WebServer": {
        if (method === "on") {
          const path = textOf(args[0], host, at, `${objectName}.on`);
          const fnSlot = args[1];
          if (fnSlot?.k === "ptr" && fnSlot.base) {
            this.serverRoutes.get(objectName)?.set(path, fnSlot.base.label);
          }
          this.emit(host, "http", "route", path);
          return VOID;
        }
        if (method === "begin") {
          this.emit(host, "http", "server-begin", "port:80", { status: 200 });
          return VOID;
        }
        if (method === "handleClient") {
          const now = host.clockMs();
          this.activeServerName = objectName;
          while (this.nextHttp < this.httpRequests.length) {
            const req = this.httpRequests[this.nextHttp] as HttpRequestInput;
            if ((req.atMs ?? 0) > now) break;
            this.nextHttp++;
            this.emit(host, "http", `req-${req.method}`, req.path, {
              ...(req.body !== undefined && { payload: req.body }),
            });
            const handlerName = this.serverRoutes.get(objectName)?.get(req.path);
            if (handlerName) host.callByName(handlerName, [], at);
          }
          return VOID;
        }
        if (method === "send") {
          const status = host.integerOf(args[0], at);
          const payload = textOf(args[2], host, at, `${objectName}.send`);
          this.emit(host, "http", "send", this.activeServerName || "port:80", { status, payload });
          return VOID;
        }
        return VOID;
      }
      case "PubSubClient": {
        if (method === "setServer") {
          const broker = textOf(args[0], host, at, `${objectName}.setServer`);
          const port = host.integerOf(args[1], at);
          const clientName = this.mqttClientOf.get(objectName) ?? "";
          const isTlsClient = this.secureClients.has(clientName);
          const verified = isTlsClient && !this.insecureClients.has(clientName) && port === 8883;
          const plaintext = port === 1883 || !isTlsClient;
          let warningCode: string | undefined;
          if (plaintext) {
            warningCode = "mqtt-plaintext-1883";
            host.warn(
              warningCode,
              `MQTT connection to ${broker}:${port} is unencrypted (use WiFiClientSecure on port 8883 for TLS)`,
              at,
            );
          }
          this.mqttHost.set(objectName, { host: broker, port, secure: verified, connected: false });
          this.emit(host, "mqtt", "setServer", `${broker}:${port}`, {
            secure: verified,
            ...(warningCode && { warningCode }),
          });
          return VOID;
        }
        if (method === "setCallback") return VOID;
        if (method === "connect") {
          const info = this.mqttHost.get(objectName);
          if (info) info.connected = true;
          const clientId = textOf(args[0], host, at, `${objectName}.connect`);
          this.emit(host, "mqtt", "connect", info ? `${info.host}:${info.port}` : clientId, {
            payload: clientId,
            status: 0,
            secure: info?.secure ?? false,
          });
          return boolVal(true);
        }
        if (method === "connected") return boolVal(this.mqttHost.get(objectName)?.connected ?? false);
        if (method === "publish") {
          const info = this.mqttHost.get(objectName);
          const topic = textOf(args[0], host, at, `${objectName}.publish`);
          const payload = textOf(args[1], host, at, `${objectName}.publish`);
          this.emit(host, "mqtt", "publish", topic, {
            payload,
            bytes: payload.length,
            secure: info?.secure ?? false,
            ...(info && !info.secure && info.port === 1883 && { warningCode: "mqtt-plaintext-1883" }),
          });
          return boolVal(true);
        }
        if (method === "subscribe") {
          const info = this.mqttHost.get(objectName);
          const topic = textOf(args[0], host, at, `${objectName}.subscribe`);
          const qos = args[1] ? host.integerOf(args[1], at) : 0;
          this.emit(host, "mqtt", "subscribe", topic, {
            payload: `QoS ${qos}`,
            secure: info?.secure ?? false,
          });
          return boolVal(true);
        }
        if (method === "loop") return boolVal(this.mqttHost.get(objectName)?.connected ?? false);
        return VOID;
      }
      case "BlynkTimer": {
        if (method === "setInterval") {
          const intervalMs = Math.max(1, host.integerOf(args[0], at));
          this.timers.push({ intervalMs, nextAt: host.clockMs() + intervalMs, callback: args[1] ?? VOID });
          return intVal(this.timers.length - 1);
        }
        if (method === "run") {
          const now = host.clockMs();
          for (const timer of this.timers) {
            if (now >= timer.nextAt) {
              timer.nextAt = now + timer.intervalMs;
              host.callPointer(timer.callback, [], at);
            }
          }
          return VOID;
        }
        return VOID;
      }
      case "BlynkParam": {
        const raw = this.blynkParamStack.at(-1) ?? 0;
        if (method === "asInt") return intVal(Math.trunc(Number(raw) || 0));
        if (method === "asFloat") return { k: "num", type: T.float, n: Math.fround(Number(raw) || 0) };
        if (method === "asDouble") return { k: "num", type: T.double, n: Number(raw) || 0 };
        if (method === "asStr") return str(String(raw));
        return intVal(0);
      }
      default:
        return VOID;
    }
  }
}
