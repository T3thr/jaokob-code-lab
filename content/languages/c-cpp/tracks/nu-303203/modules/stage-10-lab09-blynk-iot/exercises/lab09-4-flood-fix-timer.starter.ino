/* การทดลองที่ 9-4 Errata: ลืม pinMode(LED, OUTPUT) และยิง virtualWrite ทุก 10 ms · โค้ดตั้งต้น */
#include "secrets.h"
#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int LED_PIN = 23;
const int LDR_PIN = 35;

void setup() {
  Serial.begin(115200);
  // TODO 1: ลืมตั้ง pinMode(LED_PIN, OUTPUT);
  Blynk.begin(BLYNK_AUTH_TOKEN, SECRET_SSID, SECRET_PASS);
}

void loop() {
  Blynk.run();
  int raw = analogRead(LDR_PIN);
  if (raw > 2000) {
    digitalWrite(LED_PIN, HIGH);
    Blynk.virtualWrite(V4, 1); // TODO 2: ยิงทุกรอบ loop() ทำให้เกิด blynk-flood-rate-limit
  } else {
    digitalWrite(LED_PIN, LOW);
    Blynk.virtualWrite(V4, 0);
  }
  delay(10);
}
