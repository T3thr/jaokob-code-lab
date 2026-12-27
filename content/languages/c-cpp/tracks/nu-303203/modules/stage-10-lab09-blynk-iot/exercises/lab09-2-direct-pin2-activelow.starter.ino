/* การทดลองที่ 9-2 Direct Digital Pin 2 Active-LOW (NodeMCU D4) · โค้ดตั้งต้น */
#include "secrets.h"
#include <ESP8266WiFi.h>
#include <BlynkSimpleEsp8266.h>

char ssid[] = SECRET_SSID;
char pass[] = SECRET_PASS;

void setup() {
  Serial.begin(115200);
  pinMode(D4, OUTPUT);
  digitalWrite(D4, HIGH); // OFF (Active-LOW)
  Blynk.begin(BLYNK_AUTH_TOKEN, ssid, pass);
}

void loop() {
  // TODO: เรียก Blynk.run() เพื่อรับคำสั่ง Direct Digital Pin 2 จาก Dashboard
}
