/*
 * การทดลองที่ 9 (Blynk IoT รวมระบบ + แบบฝึกหัดท้ายบท 3 ฟิลด์) · โค้ดตั้งต้นที่มีบั๊กจาก Lab 9-3 และ 9-4
 * 1) Lab 9-3: ลืม ledcAttach/ledcWrite ที่ขา ENA (GPIO 18) ทำให้มอเตอร์ไม่หมุนเมื่อถอดจัมเปอร์
 * 2) Lab 9-4: ยิง Blynk.virtualWrite(V4, ...) ทุกรอบ loop() ทุก 10 ms จนโดน blynk-flood-rate-limit
 * 3) ขาดการส่งค่า 3 ฟิลด์ (V6 raw, V7 volt, V8 lux) และตัวกันแรงดัน 0 V ก่อนเรียก pow()
 */
#include "secrets.h"
#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int LAMP_PIN = 23; // LED1 แทน Built-in LED (ESP32 Active-HIGH)
const int IN1 = 17;
const int IN2 = 19;
const int ENA = 18;
const int LDR_PIN = 35; // ADC1 ปลอดภัยกับ Wi-Fi

char ssid[] = SECRET_SSID;
char pass[] = SECRET_PASS;
int motorSpeed = 0;

BLYNK_WRITE(V0) {
  int value = param.asInt();
  Blynk.virtualWrite(V1, value);
  Blynk.virtualWrite(V2, value);
}

BLYNK_WRITE(V3) {
  int dir = param.asInt();
  if (dir == 1) {
    digitalWrite(IN1, HIGH);
    digitalWrite(IN2, LOW);
  } else {
    digitalWrite(IN1, LOW);
    digitalWrite(IN2, HIGH);
  }
}

BLYNK_WRITE(V5) {
  motorSpeed = param.asInt();
  // TODO 1: สั่ง ledcWrite(ENA, motorSpeed) หลังตั้งค่า ledcAttach(ENA, 5000, 10) ใน setup()
}

void setup() {
  Serial.begin(115200);
  pinMode(LAMP_PIN, OUTPUT);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  Blynk.begin(BLYNK_AUTH_TOKEN, ssid, pass);
}

void loop() {
  Blynk.run();
  int raw = analogRead(LDR_PIN);
  bool lamp = raw > 2000;
  digitalWrite(LAMP_PIN, lamp ? HIGH : LOW);
  // TODO 2: ย้ายการส่งทั้งหมดเข้า BlynkTimer (ทุก 1000 ms) แทนการยิงถี่ทุก 10 ms
  for (int i = 0; i < 3; i++) {
    Blynk.virtualWrite(V4, lamp ? 1 : 0);
    delay(10);
  }
}
