// NU 303203 lab-manual idioms (FR-P2-RUN-002), worded once so Tier A and Tier B report them alike.

export const NU_COMPAT = {
  implicitMain:
    "NU 303203 Compat: 'main()' has no return type (C89 implicit int). ISO C11/C23 require it to be written: 'int main(void)'. Ending main with 'return 0;' is optional (falling off the end returns 0) but the clearer convention",
  conio:
    "NU 303203 Compat: <conio.h> and getch() exist only on Windows compilers (Turbo C, MinGW). ISO C11/C23 reads a key with getchar() from <stdio.h>; here getch() waits for one key in the live terminal, while pre-filled stdin gives it the next byte, or 0 at end of input",
  quotedHeader: (header: string) =>
    `NU 303203 Compat: #include "${header}" searches the project folder first. Standard headers use angle brackets: #include <${header}>`,
  adc10:
    "NU 303203 Compat: A0 on the ESP8266 is a 10-bit ADC (0 to 1023), so this reading of GPIO 34 is scaled down from the ESP32's 12-bit ADC1 (0 to 4095). In an ESP32 sketch, analogRead(34) has a full scale of 4095",
  analogWrite:
    "NU 303203 Compat: analogWrite(pin, 0 to 1023) is the manual's 10-bit ESP8266 PWM call. On Arduino-ESP32 core 3.x, call ledcAttach(pin, 5000, 10) once in setup(), then ledcWrite(pin, duty)",
  esp8266Wifi:
    "NU 303203 Compat: <ESP8266WiFi.h> targets NodeMCU V.3 (ESP8266). On Arduino-ESP32 core 3.x, replace it with #include <WiFi.h>",
  blynkEsp8266:
    "NU 303203 Compat: <BlynkSimpleEsp8266.h> targets NodeMCU V.3 (ESP8266). On Arduino-ESP32 core 3.x, replace it with #include <BlynkSimpleEsp32.h>",
} as const;

/** ADC1 pin that stands in for the NodeMCU's only analog input, A0. */
export const NU_A0_GPIO = 34;

/** analogWrite() as the NU 303203 manual uses it (Lab 6): duty 0 to 1023, here on a 5 kHz LEDC channel. */
export const NU_PWM = { frequency: 5000, resolutionBits: 10, maxDuty: 1023 } as const;

const alias = (label: string, gpio: number, caution = "") => ({
  gpio,
  note: `NU 303203 Compat: ${label} is the NodeMCU V.3 (ESP8266) label for GPIO ${gpio}. ESP32 boards number pins by GPIO, so an ESP32 sketch writes ${gpio}${caution && `. Caution: GPIO ${gpio} is a strapping pin, ${caution}`}`,
});

/** NodeMCU V.3 pin labels (NU 303203 manual, figure 2.2), with cautions for the same GPIO on an ESP32. */
export const NODEMCU_PINS: Readonly<Record<string, { gpio: number; note: string }>> = {
  D0: alias("D0", 16),
  D1: alias("D1", 5, "read at reset for SDIO timing"),
  D2: alias("D2", 4),
  D3: alias("D3", 0, "and a LOW at reset starts the bootloader instead of the sketch"),
  D4: alias("D4", 2, "and a circuit that holds it HIGH at reset can block uploading"),
  D5: alias("D5", 14),
  D6: alias("D6", 12, "and a HIGH at reset selects 1.8 V flash, so most boards fail to boot"),
  D7: alias("D7", 13),
  D8: alias("D8", 15, "and its level at reset turns the boot log on or off"),
  A0: {
    gpio: NU_A0_GPIO,
    note: `NU 303203 Compat: A0 is the NodeMCU V.3 (ESP8266) analog input. Here it stands for GPIO ${NU_A0_GPIO}, an input-only ADC1 pin of the ESP32 that accepts 0 to 3.3 V`,
  },
};

export const STRICT_REJECT = {
  implicitMain:
    "'main' has no return type: ISO C99 and later (C11/C23) reject implicit int, so write 'int main(void)', or turn on NU 303203 Compat Mode for lab-manual code",
  conio:
    "'conio.h' is a Windows-only header, not ISO C: use getchar() from <stdio.h>, or turn on NU 303203 Compat Mode for lab-manual code",
  getch:
    "implicit declaration of function 'getch': getch() is not ISO C, use getchar() from <stdio.h>, or turn on NU 303203 Compat Mode for lab-manual code",
  /** Rejected in both modes: a sketch has no console keyboard. */
  conioSketch:
    "'conio.h' is a Windows-only console header and an ESP32 has no console keyboard: read keys sent over USB with Serial.available() and Serial.read()",
  analogWrite:
    "analogWrite() is off in strict mode: call ledcAttach(pin, 5000, 10) once, then ledcWrite(pin, duty), as Arduino-ESP32 core 3.x does, or turn on NU 303203 Compat Mode for lab-manual code",
  esp8266Wifi:
    "'ESP8266WiFi.h' is an ESP8266 header: on Arduino-ESP32 core 3.x use #include <WiFi.h>, or turn on NU 303203 Compat Mode for lab-manual code",
  blynkEsp8266:
    "'BlynkSimpleEsp8266.h' is an ESP8266 header: on Arduino-ESP32 core 3.x use #include <BlynkSimpleEsp32.h>, or turn on NU 303203 Compat Mode for lab-manual code",
} as const;

/** Headers the NU 303203 manual writes in quotes although they ship with the compiler. */
export const STANDARD_HEADERS: readonly string[] = [
  "stdio.h",
  "stdlib.h",
  "string.h",
  "math.h",
  "stdint.h",
  "stdbool.h",
];
