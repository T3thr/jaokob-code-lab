/* การทดลองที่ 8-2 ตามสมุดหน้า 85-87 · โค้ดตั้งต้น */
#include "ThingSpeak.h"
#include "secrets.h"
#include <ESP8266WiFi.h>

const int LAMP_PIN = 23;
char ssid[] = SECRET_SSID;
char pass[] = SECRET_PASS;
WiFiClient client;
unsigned long myChannelNumber = SECRET_CH_ID;
const char *myWriteAPIKey = SECRET_WRITE_APIKEY;

void setup() {
  Serial.begin(115200);
  pinMode(LAMP_PIN, OUTPUT);
  WiFi.mode(WIFI_STA);
  ThingSpeak.begin(client);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    WiFi.begin(ssid, pass);
    while (WiFi.status() != WL_CONNECTED) delay(5000);
  }
  int data_LDR = analogRead(A0); // 10-bit (0..1023)
  int x = ThingSpeak.writeField(myChannelNumber, 1, data_LDR, myWriteAPIKey);
  if (x == 200) Serial.println("LDR=" + String(data_LDR));
  // TODO: เปิด Lamp Indicator (GPIO 23) เมื่อ data_LDR > 500
  digitalWrite(LAMP_PIN, LOW);
  delay(20000);
}
