#include <WiFi.h>
#include <WebServer.h>

const int LED_26 = 26;
const int LED_27 = 27;
WebServer server(80);

void handle26On() {
  digitalWrite(LED_26, HIGH);
  Serial.println("GPIO26=ON");
  server.send(200, "text/plain", "GPIO26=ON");
}

void handle27On() {
  digitalWrite(LED_27, HIGH);
  Serial.println("GPIO27=ON");
  server.send(200, "text/plain", "GPIO27=ON");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_26, OUTPUT);
  pinMode(LED_27, OUTPUT);
  digitalWrite(LED_26, LOW);
  digitalWrite(LED_27, LOW);
  WiFi.begin("LabWiFi", "pass");
  server.on("/26/on", handle26On);
  server.on("/27/on", handle27On);
  server.begin();
  Serial.println("HTTP 80 READY");
}

void loop() {
  server.handleClient();
}
