#include <WiFi.h>
#include "secrets.h"

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.STA.begin();
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("STA CONNECTED");
    Serial.println("IP=" + WiFi.localIP());
    Serial.println("MAC=" + WiFi.macAddress());
  }
}

void loop() {}
