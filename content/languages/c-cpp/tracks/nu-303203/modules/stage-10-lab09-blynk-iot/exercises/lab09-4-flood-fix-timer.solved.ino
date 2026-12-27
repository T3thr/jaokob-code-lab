/* การทดลองที่ 9-4 Errata: เพิ่ม pinMode(LED, OUTPUT) และใช้ BlynkTimer กัน Flood · เฉลย */
#include "secrets.h"
#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int LED_PIN = 23;
const int LDR_PIN = 35;
BlynkTimer timer;

void sendLamp() {
  int raw = analogRead(LDR_PIN);
  bool on = raw > 2000;
  digitalWrite(LED_PIN, on ? HIGH : LOW);
  Blynk.virtualWrite(V4, on ? 1 : 0);
  Serial.println(on ? "LAMP=ON" : "LAMP=OFF");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  Blynk.begin(BLYNK_AUTH_TOKEN, SECRET_SSID, SECRET_PASS);
  timer.setInterval(1000, sendLamp);
}

void loop() {
  Blynk.run();
  timer.run();
}
