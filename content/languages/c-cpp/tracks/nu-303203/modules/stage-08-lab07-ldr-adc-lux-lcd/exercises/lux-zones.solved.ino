/*
 * ตารางที่ 7.1 ตรงเส้นแบ่งพอดี · เฉลย
 */
const float SAMPLES[] = {20, 20.5, 100, 100.5, 200, 200.5};

bool relayOne(float lux) {
  return (lux > 20 && lux <= 100) || lux > 200;
}

bool relayTwo(float lux) {
  return lux > 100;
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 6; i++) {
    Serial.print(SAMPLES[i], 1);
    Serial.print(relayOne(SAMPLES[i]) ? " ON" : " OFF");
    Serial.println(relayTwo(SAMPLES[i]) ? " ON" : " OFF");
  }
}

void loop() {}
