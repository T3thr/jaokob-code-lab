#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include "secrets.h"

const int LED_PIN = 23;
const int BTN_PIN = 4;
const int SOIL_PIN = 4;
const int RELAY_PIN = 16;
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

WiFiClientSecure net;
PubSubClient mqtt(net);
bool stopped = false;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(BTN_PIN, INPUT_PULLUP);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);

  digitalWrite(LED_PIN, LOW);
  digitalWrite(RELAY_PIN, HIGH);
  digitalWrite(IN1_PIN, HIGH);
  digitalWrite(IN2_PIN, LOW);

  WiFi.mode(WIFI_STA);
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  net.setInsecure();
  mqtt.setServer(SECRET_BROKER, 8883);
  mqtt.connect("esp32-defense");
  Serial.println("DEFENSE START");
}

void loop() {
  int pct = map(analogRead(SOIL_PIN), 0, 4095, 0, 100);
  mqtt.publish("nu01/defense/soil", String(pct));
  Serial.println("PUB soil=" + String(pct) + "%");
  delay(2000);
  if (!stopped && digitalRead(BTN_PIN) == LOW) {
    stopped = true;
    digitalWrite(RELAY_PIN, HIGH);
    digitalWrite(LED_PIN, LOW);
    Serial.println("ESTOP relay=OFF");
  }
}
