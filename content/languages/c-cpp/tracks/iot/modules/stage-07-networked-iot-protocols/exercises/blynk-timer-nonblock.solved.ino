#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int LED_PIN = 23;
const int SOIL_PIN = 34;
BlynkTimer timer;

BLYNK_WRITE(V0) {
  int v = param.asInt();
  digitalWrite(LED_PIN, v ? HIGH : LOW);
  Serial.println("V0=" + String(v));
}

void sendSoil() {
  int pct = map(analogRead(SOIL_PIN), 0, 4095, 0, 100);
  Blynk.virtualWrite(V1, pct);
  Serial.println("SENT V1=" + String(pct));
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  Blynk.begin("TOKEN", "LabWiFi", "pass");
  timer.setInterval(1000, sendSoil);
}

void loop() {
  Blynk.run();
  timer.run();
}
