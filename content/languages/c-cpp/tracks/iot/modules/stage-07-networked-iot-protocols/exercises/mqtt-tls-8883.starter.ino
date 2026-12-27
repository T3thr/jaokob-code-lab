#include <WiFi.h>
#include <PubSubClient.h>
#include "secrets.h"

const int LED_PIN = 23;
WiFiClient net;
PubSubClient mqtt(net);

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  mqtt.setServer(SECRET_BROKER, 1883);
  mqtt.connect("esp32-lab1");
  digitalWrite(LED_PIN, HIGH);
  mqtt.publish("nu01/lab1/led", "ON");
  Serial.println("MQTT 1883");
}

void loop() {
  mqtt.loop();
}
