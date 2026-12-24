/*
 * ตัวต้านทานต่ำสุดที่ยังปลอดภัย
 * R = (3.3 - 2.0) ÷ I โดย I ต้องเป็นแอมแปร์ ไม่ใช่มิลลิแอมแปร์
 */
void setup() {
  Serial.begin(115200);
  // TODO: 20 mA และ 10 mA เท่ากับกี่แอมแปร์
  float ohmsAt20 = (3.3 - 2.0) / 20;
  float ohmsAt10 = (3.3 - 2.0) / 10;
  Serial.print("20 mA -> ");
  Serial.print(ohmsAt20, 0);
  Serial.println(" ohm");
  Serial.print("10 mA -> ");
  Serial.print(ohmsAt10, 0);
  Serial.println(" ohm");
}

void loop() {}
