/* การทดลองที่ 9-3 Errata: แก้เพิ่ม PWM ENA (GPIO 18) + รับ Analog Pin 4 · เฉลย */
#include "secrets.h"
#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int IN1 = 17;
const int IN2 = 19;
const int ENA = 18;

BLYNK_WRITE(V3) {
  int value = param.asInt();
  if (value == 1) {
    digitalWrite(IN1, HIGH);
    digitalWrite(IN2, LOW);
    Serial.println("DIR=CW");
  } else {
    digitalWrite(IN1, LOW);
    digitalWrite(IN2, HIGH);
    Serial.println("DIR=CCW");
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  ledcAttach(ENA, 5000, 10);
  ledcWrite(ENA, 512);
  Serial.println("PWM=512");
  Blynk.begin(BLYNK_AUTH_TOKEN, SECRET_SSID, SECRET_PASS);
}

void loop() {
  Blynk.run();
}
