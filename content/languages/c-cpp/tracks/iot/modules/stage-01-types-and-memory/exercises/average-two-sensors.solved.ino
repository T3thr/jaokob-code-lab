/*
 * ค่าเฉลี่ยที่ต่ำกว่าทั้งสองตัว · เฉลย
 */
void setup() {
  Serial.begin(115200);
  uint8_t left = 200;
  uint8_t right = 100;
  int sum = left + right; // บวกกันเป็น int อยู่แล้ว เก็บใน int ก็ไม่เสียเศษ
  Serial.print("sum=");
  Serial.println(sum);
  Serial.print("average=");
  Serial.println(sum / 2);
}

void loop() {}
