// The library calls each profile provides. Apart from the interpreter, so analyzeCpp() can name them on
// the page's main thread without loading the machine that runs them.
import type { ExecutionProfile } from "@cp/curriculum-schema";
import { type CType, T } from "./types.ts";

export const VOID_PTR: CType = { kind: "pointer", to: T.void };
const CHAR_PTR: CType = { kind: "pointer", to: T.char };

/** <string.h>, <stdlib.h> and <math.h>: Arduino.h pulls all three into every sketch. */
const C_LIBRARY: Record<string, CType> = {
  snprintf: T.int,
  strlen: T.sizeT,
  strcpy: CHAR_PTR,
  strncpy: CHAR_PTR,
  strcmp: T.int,
  strcat: CHAR_PTR,
  memcpy: VOID_PTR,
  memset: VOID_PTR,
  abs: T.int,
  malloc: VOID_PTR,
  calloc: VOID_PTR,
  free: T.void,
  pow: T.double,
  sqrt: T.double,
  fabs: T.double,
};

  /** Return types of the library functions each profile provides. */
export const BUILTINS: Record<ExecutionProfile, Record<string, CType>> = {
  "standard-c": {
    printf: T.int,
    scanf: T.int,
    getchar: T.int,
    fgets: CHAR_PTR,
    getch: T.int,
    exit: T.void,
    ...C_LIBRARY,
  },
  "arduino-esp32": {
    pinMode: T.void,
    digitalWrite: T.void,
    digitalRead: T.int,
    delay: T.void,
    millis: T.ulong,
    random: T.long,
    randomSeed: T.void,
    String: T.arduinoString,
    "Serial.begin": T.void,
    "Serial.print": T.uint,
    "Serial.println": T.uint,
    "Serial.printf": T.uint,
    "Serial.available": T.int,
    "Serial.read": T.int,
    ledcAttach: T.bool,
    ledcWrite: T.bool,
    /** NU 303203 Compat only: check() in run.ts rejects it in strict mode. */
    analogWrite: T.void,
    analogRead: T.uint16,
    map: T.long,
    constrain: T.long,
    attachInterrupt: T.void,
    digitalPinToInterrupt: T.int,
    "Wire.begin": T.bool,
    "Wire.beginTransmission": T.void,
    "Wire.write": T.sizeT,
    "Wire.endTransmission": T.uint8,
    "WiFi.mode": T.bool,
    "WiFi.begin": T.int,
    "WiFi.STA.begin": T.bool,
    "WiFi.status": T.int,
    "WiFi.localIP": T.arduinoString,
    "WiFi.macAddress": T.arduinoString,
    "ThingSpeak.begin": T.bool,
    "ThingSpeak.setField": T.int,
    "ThingSpeak.writeField": T.int,
    "ThingSpeak.writeFields": T.int,
    "Blynk.begin": T.void,
    "Blynk.run": T.void,
    "Blynk.virtualWrite": T.void,
    esp_now_init: T.int,
    esp_now_register_send_cb: T.int,
    esp_now_register_recv_cb: T.int,
    esp_now_add_peer: T.int,
    esp_now_send: T.int,
    ...C_LIBRARY,
  },
};

/** Methods of a `LiquidCrystal_I2C` object and what they return. */
export const LCD_METHODS: Record<string, CType> = {
  init: T.void,
  begin: T.void,
  backlight: T.void,
  clear: T.void,
  setCursor: T.void,
  print: T.sizeT,
};

/** Methods of Arduino String values. */
export const STRING_METHODS: Record<string, CType> = {
  length: T.uint,
  c_str: CHAR_PTR,
  toInt: T.long,
  toFloat: T.float,
};

/** Methods of simulated Phase 3 network objects. */
export const NET_OBJECT_METHODS: Record<string, Record<string, CType>> = {
  WiFiClient: { connected: T.bool, stop: T.void },
  WiFiClientSecure: { setCACert: T.void, setInsecure: T.void, connected: T.bool, stop: T.void },
  HTTPClient: {
    begin: T.bool,
    addHeader: T.void,
    GET: T.int,
    POST: T.int,
    PUT: T.int,
    getString: T.arduinoString,
    end: T.void,
  },
  WebServer: { on: T.void, begin: T.void, handleClient: T.void, send: T.void },
  PubSubClient: {
    setServer: T.void,
    setCallback: T.void,
    connect: T.bool,
    connected: T.bool,
    publish: T.bool,
    subscribe: T.bool,
    loop: T.bool,
  },
  BlynkTimer: { setInterval: T.int, run: T.void },
  BlynkParam: { asInt: T.int, asFloat: T.float, asDouble: T.double, asStr: CHAR_PTR },
};
