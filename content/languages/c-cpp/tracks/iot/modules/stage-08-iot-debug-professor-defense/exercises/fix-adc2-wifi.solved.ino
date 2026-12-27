#include <WiFi.h>

const int SENSOR_PIN = 34;

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.begin("LabWiFi", "pass");
  int raw = analogRead(SENSOR_PIN);
  Serial.println("RAW=" + String(raw));
}

void loop() {}
