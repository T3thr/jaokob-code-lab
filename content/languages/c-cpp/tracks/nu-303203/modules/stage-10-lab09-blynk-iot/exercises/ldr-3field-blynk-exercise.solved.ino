/* แบบฝึกหัดท้ายการทดลองที่ 9 (3 ฟิลด์บน NodeMCU 10-bit compat) · เฉลย */
#include "secrets.h"
#include <ESP8266WiFi.h>
#include <BlynkSimpleEsp8266.h>

BlynkTimer timer;

String format2(float v) {
  long whole = (long)v;
  int frac = (int)((v - whole) * 100.0 + 0.5);
  if (frac >= 100) {
    whole++;
    frac -= 100;
  }
  return String(whole) + "." + (frac < 10 ? "0" : "") + String(frac);
}

void sendLdr() {
  int raw = analogRead(A0); // 10-bit (0..1023)
  float volts = (3.3 / 1024.0) * raw;
  float safeVolts = volts < 0.01f ? 0.01f : volts;
  float lux = 42.0 * pow(safeVolts, -3.15);

  String voltStr = format2(volts);
  String luxStr = format2(lux);

  Blynk.virtualWrite(V6, raw);
  Blynk.virtualWrite(V7, voltStr);
  Blynk.virtualWrite(V8, luxStr);
  Serial.println("V6=" + String(raw) + " V7=" + voltStr + " V8=" + luxStr);
}

void setup() {
  Serial.begin(115200);
  Blynk.begin(BLYNK_AUTH_TOKEN, SECRET_SSID, SECRET_PASS);
  timer.setInterval(1000, sendLdr);
}

void loop() {
  Blynk.run();
  timer.run();
}
