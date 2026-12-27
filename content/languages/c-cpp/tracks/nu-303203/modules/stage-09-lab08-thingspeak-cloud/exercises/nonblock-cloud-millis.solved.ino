/* ส่งขึ้นคลาวด์แบบ non-blocking ด้วย millis() · เฉลย */
#include "ThingSpeak.h"
#include "secrets.h"
#include <WiFi.h>

const int LDR_PIN = 35;
const int LAMP_PIN = 23;
const int BTN_PIN = 4;

WiFiClient client;
bool estop = false;
unsigned long nextUpload = 0;

void setup() {
  Serial.begin(115200);
  pinMode(LAMP_PIN, OUTPUT);
  pinMode(BTN_PIN, INPUT_PULLUP);
  digitalWrite(LAMP_PIN, HIGH);
  WiFi.mode(WIFI_STA);
  WiFi.begin(SECRET_SSID, SECRET_PASS);
  ThingSpeak.begin(client);
}

void loop() {
  if (!estop && digitalRead(BTN_PIN) == LOW) {
    estop = true;
    digitalWrite(LAMP_PIN, LOW);
    Serial.println("ESTOP");
  }
  if ((long)(millis() - nextUpload) >= 0) {
    nextUpload = millis() + 15000UL;
    int raw = analogRead(LDR_PIN);
    ThingSpeak.writeField(SECRET_CH_ID, 1, raw, SECRET_WRITE_APIKEY);
    Serial.println("PUB=" + String(raw));
  }
  delay(50);
}
