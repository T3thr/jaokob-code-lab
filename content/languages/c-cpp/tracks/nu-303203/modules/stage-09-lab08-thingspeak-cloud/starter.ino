/*
 * การทดลองที่ 8 (แบบฝึกหัดท้ายบท 3 ฟิลด์) · โค้ดตั้งต้น
 * 1) แก้ขาเซนเซอร์จาก ADC2 (GPIO 4) เป็น ADC1 (GPIO 35)
 * 2) กันแรงดัน 0 V ก่อนเรียก pow(volts, -3.15) ไม่ให้ได้ inf
 * 3) เรียก WiFi.begin() หนึ่งครั้งก่อนลูป while และส่ง 3 ฟิลด์ขึ้น ThingSpeak ทุก 20 วินาที
 */
#include "ThingSpeak.h"
#include "secrets.h"
#include <WiFi.h>

const int LDR_PIN = 4;   // TODO 1: ขา ADC2 ชนกับ Wi-Fi ให้ย้ายไป ADC1 (GPIO 35)
const int LAMP_PIN = 23; // LED1 แทน Lamp Indicator (ปลอดภัยกับ Wi-Fi)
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
    while (WiFi.status() != WL_CONNECTED) {
      WiFi.begin(ssid, pass); // TODO 2: ย้ายออกมานอกลูป while
      delay(5000);
    }
  }

  int raw = analogRead(LDR_PIN);
  float volts = raw * 3.3 / ADC_MAX;
  // TODO 3: กันแรงดันต่ำกว่า 0.01f ก่อนเรียก pow เพื่อป้องกัน inf
  float lux = 42.0 * pow(volts, -3.15);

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
  delay(5000); // TODO 4: เร็วกว่าขีดจำกัด 15 วินาทีของแพ็กเกจฟรี ให้เปลี่ยนเป็น 20000
}
