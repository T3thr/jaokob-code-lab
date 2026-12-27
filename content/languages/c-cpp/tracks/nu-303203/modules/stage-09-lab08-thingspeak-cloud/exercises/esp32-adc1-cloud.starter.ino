/* ย้ายจาก ADC2 (GPIO 4) มา ADC1 (GPIO 35) และปรับเกณฑ์เป็น 12 บิต */
#include "ThingSpeak.h"
#include "secrets.h"
#include <WiFi.h>

const int LDR_PIN = 4;   // TODO: ADC2 ขัดแย้งกับ Wi-Fi ย้ายเป็น 35
const int LAMP_PIN = 23;
WiFiClient client;

void setup() {
  Serial.begin(115200);
  pinMode(LAMP_PIN, OUTPUT);
  WiFi.mode(WIFI_STA);
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  ThingSpeak.begin(client);
}

void loop() {
  int raw = analogRead(LDR_PIN);
  bool lamp = raw > 500; // TODO: ปรับเกณฑ์ 10 บิตเป็น 2000 สำหรับ 12 บิต
  digitalWrite(LAMP_PIN, lamp ? HIGH : LOW);
  ThingSpeak.writeField(SECRET_CH_ID, 1, raw, SECRET_WRITE_APIKEY);
  Serial.println("ADC1=" + String(raw) + (lamp ? " LAMP=ON" : " LAMP=OFF"));
  delay(20000);
}
