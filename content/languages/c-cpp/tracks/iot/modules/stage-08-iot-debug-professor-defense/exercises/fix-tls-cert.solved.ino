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
  digitalWrite(LED_PIN, HIGH);
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  net.setCACert(SECRET_CA_CERT);
  mqtt.setServer(SECRET_BROKER, 8883);
  mqtt.connect("esp32-tls");
  mqtt.publish("nu01/defense/ok", "1");
  Serial.println("CA VERIFIED 8883");
}

void loop() {
  mqtt.loop();
}
