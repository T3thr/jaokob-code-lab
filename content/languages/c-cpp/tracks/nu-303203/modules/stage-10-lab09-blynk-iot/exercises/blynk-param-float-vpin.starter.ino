/* อ่านค่าทศนิยมจาก Virtual Pin ด้วย param.asFloat() · โค้ดตั้งต้น */
#include "secrets.h"
#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int LED_PIN = 23;
const int LDR_PIN = 35;
float thresholdV = 1.50;
BlynkTimer timer;

BLYNK_WRITE(V5) {
  // TODO: เปลี่ยนจาก asInt() เป็น asFloat() เพื่อเก็บทศนิยมของแรงดันเกณฑ์
  thresholdV = param.asInt();
}

void checkLight() {
  float volts = analogRead(LDR_PIN) * 3.3 / 4095.0;
  bool on = volts > thresholdV;
  digitalWrite(LED_PIN, on ? HIGH : LOW);
  Blynk.virtualWrite(V4, on ? 1 : 0);
  Serial.print("V=");
  Serial.print(volts, 2);
  Serial.print(" THR=");
  Serial.println(thresholdV, 2);
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  Blynk.begin(BLYNK_AUTH_TOKEN, SECRET_SSID, SECRET_PASS);
  timer.setInterval(1000, checkLight);
}

void loop() {
  Blynk.run();
  timer.run();
}
