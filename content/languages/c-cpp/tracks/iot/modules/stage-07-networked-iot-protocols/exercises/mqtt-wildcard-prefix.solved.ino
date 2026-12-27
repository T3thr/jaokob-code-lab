#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>

const int SOIL_PIN = 34;
WiFiClientSecure net;
PubSubClient mqtt(net);

void setup() {
  Serial.begin(115200);
  WiFi.begin("LabWiFi", "pass");
  net.setCACert("PLACEHOLDER_CA_PEM");
  mqtt.setServer("broker.example", 8883);
  mqtt.connect("esp32-g1");
  mqtt.subscribe("nu01/smartfarm/+/soil_moisture", 1);
  int pct = map(analogRead(SOIL_PIN), 0, 4095, 0, 100);
  mqtt.publish("nu01/smartfarm/g1/soil_moisture", String(pct));
  Serial.println("SUB OK");
  Serial.println("SOIL=" + String(pct));
}

void loop() {
  mqtt.loop();
}
