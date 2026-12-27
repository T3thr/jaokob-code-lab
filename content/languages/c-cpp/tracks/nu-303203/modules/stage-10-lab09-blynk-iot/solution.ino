/*
 * การทดลองที่ 9 (Blynk IoT รวมระบบ + แบบฝึกหัดท้ายบท 3 ฟิลด์) · เฉลยบน ESP32 Core 3.x
 * แก้บั๊ก Lab 9-3 (เพิ่ม PWM ENA) และ Lab 9-4 (เพิ่ม pinMode + BlynkTimer กัน Flood)
 */
#include "secrets.h"
#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int LAMP_PIN = 23; // LED1 (ESP32 Active-HIGH, เลี่ยง Strapping Pin GPIO 2)
const int IN1 = 17;
const int IN2 = 19;
const int ENA = 18;
const int LDR_PIN = 35; // ADC1 ปลอดภัยเมื่อเปิด Wi-Fi

char ssid[] = SECRET_SSID;
char pass[] = SECRET_PASS;
BlynkTimer timer;
int motorSpeed = 0;

String format2(float v) {
  long whole = (long)v;
  int frac = (int)((v - whole) * 100.0 + 0.5);
  if (frac >= 100) {
    whole++;
    frac -= 100;
  }
  return String(whole) + "." + (frac < 10 ? "0" : "") + String(frac);
}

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
  if (motorSpeed < 0) motorSpeed = 0;
  if (motorSpeed > 1023) motorSpeed = 1023;
  ledcWrite(ENA, motorSpeed);
}

void sendTelemetry() {
  int raw = analogRead(LDR_PIN);
  float volts = raw * 3.3 / 4095.0;
  float safeVolts = volts < 0.01f ? 0.01f : volts;
  float lux = 42.0 * pow(safeVolts, -3.15);
  bool lamp = raw > 2000;

  String voltStr = format2(volts);
  String luxStr = format2(lux);

  digitalWrite(LAMP_PIN, lamp ? HIGH : LOW);
  Blynk.virtualWrite(V4, lamp ? 1 : 0);
  Blynk.virtualWrite(V6, raw);
  Blynk.virtualWrite(V7, voltStr);
  Blynk.virtualWrite(V8, luxStr);
  Serial.println("raw=" + String(raw) + " V=" + voltStr + " lux=" + luxStr + (lamp ? " LAMP=ON" : " LAMP=OFF"));
}

void setup() {
  Serial.begin(115200);
  pinMode(LAMP_PIN, OUTPUT);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  ledcAttach(ENA, 5000, 10);
  ledcWrite(ENA, 0);
  Blynk.begin(BLYNK_AUTH_TOKEN, ssid, pass);
  timer.setInterval(1000, sendTelemetry);
}

void loop() {
  Blynk.run();
  timer.run();
}
