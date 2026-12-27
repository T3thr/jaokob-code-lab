/* การทดลองที่ 8-1 ตามสมุดหน้า 83-84 (เปลี่ยน .c เป็น .ino และใช้เครื่องหมายคำพูดตรง) */
#include "ThingSpeak.h"
#include "secrets.h"
#include <ESP8266WiFi.h>

char ssid[] = SECRET_SSID;
char pass[] = SECRET_PASS;
WiFiClient client;

unsigned long myChannelNumber = SECRET_CH_ID;
const char *myWriteAPIKey = SECRET_WRITE_APIKEY;
int testData = 0;

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  ThingSpeak.begin(client);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.print("Attempting to connect to SSID: ");
    Serial.println(SECRET_SSID);
    WiFi.begin(ssid, pass);
    while (WiFi.status() != WL_CONNECTED) {
      delay(5000);
    }
    Serial.println("Connected.");
  }

  int x = ThingSpeak.writeField(myChannelNumber, 1, testData, myWriteAPIKey);
  if (x == 200) {
    Serial.println("Channel update successful: " + String(testData));
  } else {
    Serial.println("Problem updating channel. HTTP error code " + String(x));
  }

  testData++;
  if (testData > 99) testData = 0;
  delay(20000);
}
