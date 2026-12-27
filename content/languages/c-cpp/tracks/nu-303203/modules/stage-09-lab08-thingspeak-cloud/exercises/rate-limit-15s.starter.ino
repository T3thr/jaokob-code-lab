/* รักษาระยะห่าง 15 วินาทีของ ThingSpeak ฟรี · โค้ดตั้งต้น */
#include "ThingSpeak.h"
#include "secrets.h"
#include <WiFi.h>

WiFiClient client;
int sample = 1;

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  ThingSpeak.begin(client);
}

void loop() {
  int x = ThingSpeak.writeField(SECRET_CH_ID, 1, sample, SECRET_WRITE_APIKEY);
  if (x == 200) Serial.println("SENT=" + String(sample));
  sample++;
  delay(5000); // TODO: เร็วเกิน 15000 ms ทำให้เกิด thingspeak-rate-limit
}
