#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include "secrets.h"

const int LED_PIN = 23;
WiFiClientSecure net;
PubSubClient mqtt(net);

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  net.setCACert(SECRET_CA_CERT);
  mqtt.setServer(SECRET_BROKER, 8883);
  mqtt.connect("esp32-lab1");
  digitalWrite(LED_PIN, HIGH);
  mqtt.publish("nu01/lab1/led", "ON");
  Serial.println("MQTT TLS OK");
}

void loop() {
  mqtt.loop();
}
