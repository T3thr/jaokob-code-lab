/* แยก secrets.h และย้ายการเชื่อม Wi-Fi สู่ ESP32 (<WiFi.h>) */
#include "ThingSpeak.h"
#include "secrets.h"
#include <ESP8266WiFi.h> // TODO: เปลี่ยนเป็น <WiFi.h>

char ssid[] = SECRET_SSID;
char pass[] = SECRET_PASS;
WiFiClient client;

unsigned long myChannelNumber = SECRET_CH_ID;
const char *myWriteAPIKey = SECRET_WRITE_APIKEY;

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  ThingSpeak.begin(client);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    while (WiFi.status() != WL_CONNECTED) {
      WiFi.begin(ssid, pass);
      delay(5000);
    }
  }
  int x = ThingSpeak.writeField(myChannelNumber, 1, 28, myWriteAPIKey);
  if (x == 200) Serial.println("NODEMCU CH OK");
  delay(20000);
}
