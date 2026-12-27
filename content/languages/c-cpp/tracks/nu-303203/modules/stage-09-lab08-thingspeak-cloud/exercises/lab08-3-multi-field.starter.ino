/* การทดลองที่ 8-3 ตามสมุดหน้า 88-90 · โค้ดตั้งต้น */
#include "ThingSpeak.h"
#include "secrets.h"
#include <ESP8266WiFi.h>

char ssid[] = SECRET_SSID;
char pass[] = SECRET_PASS;
WiFiClient client;
unsigned long myChannelNumber = SECRET_CH_ID;
const char *myWriteAPIKey = SECRET_WRITE_APIKEY;

int number1 = 0;

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  ThingSpeak.begin(client);
  randomSeed(42);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    WiFi.begin(ssid, pass);
    while (WiFi.status() != WL_CONNECTED) delay(5000);
  }
  int number2 = random(0, 100);
  int number3 = random(0, 100);
  int number4 = random(0, 100);

  ThingSpeak.setField(1, number1);
  // TODO: เพิ่ม setField สำหรับ Field 2, 3, 4 แล้วเรียก writeFields
  int x = ThingSpeak.writeField(myChannelNumber, 1, number1, myWriteAPIKey);
  if (x == 200) Serial.println("MULTI OK n1=" + String(number1));
  number1++;
  if (number1 > 99) number1 = 0;
  delay(20000);
}
