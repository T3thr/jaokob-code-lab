/* แบบฝึกหัดท้ายการทดลองที่ 8 (NodeMCU 10-bit compat) · โค้ดตั้งต้น */
#include "ThingSpeak.h"
#include "secrets.h"
#include <ESP8266WiFi.h>

WiFiClient client;

String format2(float v) {
  long whole = (long)v;
  int frac = (int)((v - whole) * 100.0 + 0.5);
  if (frac >= 100) {
    whole++;
    frac -= 100;
  }
  return String(whole) + "." + (frac < 10 ? "0" : "") + String(frac);
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  ThingSpeak.begin(client);
}

void loop() {
  int raw = analogRead(A0); // 10-bit (0..1023)
  float volts = (3.3 / 1024.0) * raw;
  // TODO: กันแรงดัน 0 V ก่อนเรียก pow แล้วส่ง 3 ฟิลด์ด้วย setField + writeFields
  float lux = 42.0 * pow(volts, -3.15);

  String voltStr = format2(volts);
  String luxStr = format2(lux);

  ThingSpeak.setField(1, raw);
  ThingSpeak.writeFields(SECRET_CH_ID, SECRET_WRITE_APIKEY);
  Serial.println("F1=" + String(raw) + " F2=" + voltStr + " F3=" + luxStr);
  delay(20000);
}
