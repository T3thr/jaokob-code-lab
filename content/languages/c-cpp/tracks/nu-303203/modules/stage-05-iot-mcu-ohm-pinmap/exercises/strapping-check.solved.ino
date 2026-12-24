/*
 * ขาไหนเสี่ยงบน ESP32 · เฉลย
 */
int pins[] = {D0, D1, D2, D3, D4, D5, D6, D7, D8};

bool isStrapping(int gpio) {
  return gpio == 0 || gpio == 2 || gpio == 5 || gpio == 12 || gpio == 15;
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 9; i++) {
    Serial.print("D");
    Serial.print(i);
    Serial.print(" GPIO ");
    Serial.print(pins[i]);
    Serial.println(isStrapping(pins[i]) ? " AVOID" : " ok");
  }
}

void loop() {}
