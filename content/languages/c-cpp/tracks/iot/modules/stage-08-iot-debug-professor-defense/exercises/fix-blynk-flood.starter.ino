#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int SOIL_PIN = 34;

BLYNK_WRITE(V0) {
  Serial.println("V0=" + String(param.asInt()));
}

void setup() {
  Serial.begin(115200);
  Blynk.begin("TOKEN", "LabWiFi", "pass");
}

void loop() {
  Blynk.run();
  int pct = map(analogRead(SOIL_PIN), 0, 4095, 0, 100);
  Blynk.virtualWrite(V1, pct);
  Serial.println("BLYNK V1=" + String(pct));
  delay(10);
}
