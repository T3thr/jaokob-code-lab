#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include "secrets.h"

const int LED_PIN = 23;
const int BTN_PIN = 4;
const int SOIL_PIN = 34;
const int RELAY_PIN = 16;
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

WiFiClientSecure net;
PubSubClient mqtt(net);
unsigned long nextPub = 0;
bool stopped = false;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(BTN_PIN, INPUT_PULLUP);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);

  ledcAttach(ENA_PIN, 5000, 8);
  ledcWrite(ENA_PIN, 128);

  digitalWrite(LED_PIN, HIGH);
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(IN1_PIN, HIGH);
  digitalWrite(IN2_PIN, LOW);

  WiFi.mode(WIFI_STA);
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  net.setCACert(SECRET_CA_CERT);
  mqtt.setServer(SECRET_BROKER, 8883);
  mqtt.connect("esp32-defense");

  nextPub = millis();
  Serial.println("DEFENSE READY");
}

void loop() {
  mqtt.loop();
  if (!stopped && digitalRead(BTN_PIN) == LOW) {
    stopped = true;
    digitalWrite(RELAY_PIN, HIGH);
    digitalWrite(LED_PIN, LOW);
    ledcWrite(ENA_PIN, 0);
    Serial.println("ESTOP relay=OFF");
  }
  if ((long)(millis() - nextPub) >= 0) {
    nextPub += 500;
    int pct = map(analogRead(SOIL_PIN), 0, 4095, 0, 100);
    mqtt.publish("nu01/defense/soil", String(pct));
    Serial.println("PUB soil=" + String(pct) + "%");
  }
}
