/* ส่ง Blynk เฉพาะเมื่อสถานะเปลี่ยน (Edge-Triggered) · เฉลย */
#include "secrets.h"
#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int LED_PIN = 23;
const int LDR_PIN = 35;
BlynkTimer timer;
int lastState = -1;

void checkLamp() {
  int state = analogRead(LDR_PIN) > 2000 ? 1 : 0;
  digitalWrite(LED_PIN, state ? HIGH : LOW);
  if (state != lastState) {
    lastState = state;
    Blynk.virtualWrite(V4, state);
    Serial.println("PUSH=" + String(state));
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  Blynk.begin(BLYNK_AUTH_TOKEN, SECRET_SSID, SECRET_PASS);
  timer.setInterval(1000, checkLamp);
}

void loop() {
  Blynk.run();
  timer.run();
}
