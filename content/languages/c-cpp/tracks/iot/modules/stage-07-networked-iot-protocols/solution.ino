#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <WebServer.h>
#include "secrets.h"

const int LED_PIN = 23;
const int SOIL_PIN = 34;

WiFiClientSecure net;
PubSubClient mqtt(net);
WebServer server(80);

void handleLedOn() {
  digitalWrite(LED_PIN, HIGH);
  server.send(200, "text/plain", "LED23=ON");
}

void handleLedOff() {
  digitalWrite(LED_PIN, LOW);
  server.send(200, "text/plain", "LED23=OFF");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

  WiFi.mode(WIFI_STA);
  WiFi.begin(SECRET_SSID, SECRET_PASS);

  net.setCACert(SECRET_CA_CERT);
  mqtt.setServer(SECRET_BROKER, 8883);
  mqtt.connect("esp32-g1");
  mqtt.subscribe("nu01/smartfarm/+/cmd", 1);

  int pct = map(analogRead(SOIL_PIN), 0, 4095, 0, 100);
  mqtt.publish("nu01/smartfarm/g1/soil", "{\"soil\":" + String(pct) + "}");
  Serial.println("TLS MQTT 8883 READY");
  Serial.println("PUB soil=" + String(pct) + "%");

  server.on("/23/on", handleLedOn);
  server.on("/23/off", handleLedOff);
  server.begin();
}

void loop() {
  mqtt.loop();
  server.handleClient();
}
