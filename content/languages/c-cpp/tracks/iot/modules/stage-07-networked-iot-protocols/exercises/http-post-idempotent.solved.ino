#include <WiFi.h>
#include <HTTPClient.h>

const int SOIL_PIN = 34;

void setup() {
  Serial.begin(115200);
  WiFi.begin("LabWiFi", "pass");
  int pct = map(analogRead(SOIL_PIN), 0, 4095, 0, 100);
  HTTPClient http;
  http.begin("https://api.example.test/items");
  http.addHeader("Content-Type", "application/json");
  String body = "{\"name\":\"soil\",\"value\":" + String(pct) + "}";
  int code = http.POST(body);
  http.end();
  Serial.println("CODE=" + String(code));
}

void loop() {}
