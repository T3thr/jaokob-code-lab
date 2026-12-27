/*
 * การทดลองที่ 8 (แบบฝึกหัดท้ายบท 3 ฟิลด์) · เฉลยบน ESP32 Core 3.x
 * อ่าน LDR ผ่าน ADC1 (GPIO 35) ส่ง Raw ADC, Analog Volt และ Illuminance ขึ้น ThingSpeak
 */
#include "ThingSpeak.h"
#include "secrets.h"
#include <WiFi.h>

const int LDR_PIN = 35;  // ADC1 รับเข้าอย่างเดียว ปลอดภัยขณะเปิด Wi-Fi
const int LAMP_PIN = 23; // LED1 แทน Lamp Indicator (ปลอดภัยจาก Strapping Pin)
const int ADC_MAX = 4095;

char ssid[] = SECRET_SSID;
char pass[] = SECRET_PASS;
WiFiClient client;

unsigned long myChannelNumber = SECRET_CH_ID;
const char *myWriteAPIKey = SECRET_WRITE_APIKEY;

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
  pinMode(LAMP_PIN, OUTPUT);
  WiFi.mode(WIFI_STA);
  ThingSpeak.begin(client);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    WiFi.begin(ssid, pass); // เรียกหนึ่งครั้งก่อนรอลูปเพื่อไม่รีเซ็ต state machine
    while (WiFi.status() != WL_CONNECTED) {
      delay(5000);
    }
  }

  int raw = analogRead(LDR_PIN);
  float volts = raw * 3.3 / ADC_MAX;
  float safeVolts = volts < 0.01f ? 0.01f : volts;
  float lux = 42.0 * pow(safeVolts, -3.15);

  String voltStr = format2(volts);
  String luxStr = format2(lux);

  ThingSpeak.setField(1, raw);
  ThingSpeak.setField(2, voltStr);
  ThingSpeak.setField(3, luxStr);

  int x = ThingSpeak.writeFields(myChannelNumber, myWriteAPIKey);
  if (x == 200) {
    Serial.println("raw=" + String(raw) + " V=" + voltStr + " lux=" + luxStr);
  } else {
    Serial.println("Problem updating channel. HTTP error code " + String(x));
  }

  digitalWrite(LAMP_PIN, raw > 2000 ? HIGH : LOW);
  delay(20000); // รักษาระยะอัปเดต ≥ 15 วินาทีสำหรับแพ็กเกจฟรี
}
