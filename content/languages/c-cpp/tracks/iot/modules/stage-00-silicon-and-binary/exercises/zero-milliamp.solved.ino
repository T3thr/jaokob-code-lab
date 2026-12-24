/*
 * กระแสที่คำนวณได้ศูนย์ · เฉลย
 */
void setup() {
  Serial.begin(115200);
  float currentMa = (3.3 - 2.0) / 330.0 * 1000.0; // มีจุดทศนิยม จึงหารแบบมีเศษ
  Serial.print("I = ");
  Serial.print(currentMa);
  Serial.println(" mA");
}

void loop() {}
