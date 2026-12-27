#include <WiFi.h>
#include <BlynkSimpleEsp32.h>

const int SOIL_PIN = 34;
BlynkTimer timer;

BLYNK_WRITE(V0) {
  Serial.println("V0=" + String(param.asInt()));
}

void pushSoil() {
  int pct = map(analogRead(SOIL_PIN), 0, 4095, 0, 100);
  Blynk.virtualWrite(V1, pct);
  Serial.println("BLYNK V1=" + String(pct));
}

void setup() {
  Serial.begin(115200);
  Blynk.begin("TOKEN", "LabWiFi", "pass");
  timer.setInterval(250, pushSoil);
}

void loop() {
  Blynk.run();
  timer.run();
}
