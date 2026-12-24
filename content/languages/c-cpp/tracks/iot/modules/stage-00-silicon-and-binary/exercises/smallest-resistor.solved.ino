/*
 * ตัวต้านทานต่ำสุดที่ยังปลอดภัย · เฉลย
 */
void setup() {
  Serial.begin(115200);
  float ohmsAt20 = (3.3 - 2.0) / 0.020; // 20 mA = 0.020 A
  float ohmsAt10 = (3.3 - 2.0) / 0.010;
  Serial.print("20 mA -> ");
  Serial.print(ohmsAt20, 0);
  Serial.println(" ohm");
  Serial.print("10 mA -> ");
  Serial.print(ohmsAt10, 0);
  Serial.println(" ohm");
}

void loop() {}
