// The library calls each profile provides. Apart from the interpreter, so analyzeCpp() can name them on
// the page's main thread without loading the machine that runs them.
import type { ExecutionProfile } from "@cp/curriculum-schema";
import { type CType, T } from "./types.ts";

export const VOID_PTR: CType = { kind: "pointer", to: T.void };
const CHAR_PTR: CType = { kind: "pointer", to: T.char };

/** <string.h>, <stdlib.h> and <math.h>: Arduino.h pulls all three into every sketch. */
const C_LIBRARY: Record<string, CType> = {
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
