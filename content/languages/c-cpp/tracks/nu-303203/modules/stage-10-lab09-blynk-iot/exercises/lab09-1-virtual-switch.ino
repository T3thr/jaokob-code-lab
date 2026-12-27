/* การทดลองที่ 9-1 ตามสมุดหน้า 98-99 (Blynk Switch V0 -> Value V1 และ LED V2) */
#include "secrets.h"
#include <ESP8266WiFi.h>
#include <BlynkSimpleEsp8266.h>

char ssid[] = SECRET_SSID;
char pass[] = SECRET_PASS;

BLYNK_WRITE(V0) {
  int value = param.asInt();
  Blynk.virtualWrite(V1, value);
  Blynk.virtualWrite(V2, value);
  Serial.println("V0=" + String(value));
}

void setup() {
  Serial.begin(115200);
  Blynk.begin(BLYNK_AUTH_TOKEN, ssid, pass);
}

void loop() {
  Blynk.run();
}
