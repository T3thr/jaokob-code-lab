/* ย้าย LED จาก Active-LOW NodeMCU สู่ Active-HIGH ESP32 (GPIO 23) · โค้ดตั้งต้น */
#include "secrets.h"
#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int LED_PIN = 23;

BLYNK_WRITE(V0) {
  int value = param.asInt();
  // TODO: ESP32 ใช้ Active-HIGH (1 -> HIGH, 0 -> LOW) ไม่ใช่กลับขั้ว
  digitalWrite(LED_PIN, value == 1 ? LOW : HIGH);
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
