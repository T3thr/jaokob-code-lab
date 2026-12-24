/*
 * งบกระแสของไฟห้าดวง · เฉลย
 */
const int PINS[] = {23, 26, 27, 25, 33};
const int OHMS[] = {220, 330, 330, 330, 330};
const int COUNT = sizeof(PINS) / sizeof(PINS[0]);

void setup() {
  Serial.begin(115200);
  float total = 0;
  for (int i = 0; i < COUNT; i++) {
    pinMode(PINS[i], OUTPUT);
    digitalWrite(PINS[i], HIGH);
    float mA = (3.3 - 2.0) / OHMS[i] * 1000.0;
    total += mA;
    Serial.print("GPIO ");
    Serial.print(PINS[i]);
    Serial.print(" ");
    Serial.print(mA);
    Serial.println(" mA");
  }
  Serial.print("total ");
  Serial.print(total);
  Serial.println(" mA");
}

void loop() {}
