/*
 * ป้าย D0 ถึง D8 บน NodeMCU V.3 · เฉลย
 */
int pins[] = {D0, D1, D2, D3, D4, D5, D6, D7, D8};

void setup() {
  Serial.begin(9600);
  for (int i = 0; i < 9; i++) {
    Serial.print("D");
    Serial.print(i);
    Serial.print(" = GPIO ");
    Serial.println(pins[i]);
  }
}

void loop() {}
