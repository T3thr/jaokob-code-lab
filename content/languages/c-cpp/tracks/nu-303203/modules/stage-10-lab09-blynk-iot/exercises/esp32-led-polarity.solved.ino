/* ย้าย LED จาก Active-LOW NodeMCU สู่ Active-HIGH ESP32 (GPIO 23) · เฉลย */
#include "secrets.h"
#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int LED_PIN = 23;

BLYNK_WRITE(V0) {
  int value = param.asInt();
  digitalWrite(LED_PIN, value == 1 ? HIGH : LOW);
  Serial.println(value == 1 ? "LED=ON" : "LED=OFF");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  Blynk.begin(BLYNK_AUTH_TOKEN, SECRET_SSID, SECRET_PASS);
}

void loop() {
  Blynk.run();
}
