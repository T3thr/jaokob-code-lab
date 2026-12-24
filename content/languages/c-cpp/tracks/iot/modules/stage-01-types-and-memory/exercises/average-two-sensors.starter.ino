/*
 * ค่าเฉลี่ยที่ต่ำกว่าทั้งสองตัว
 * เซนเซอร์สองตัวอ่านได้ 200 กับ 100 เฉลี่ยต้องได้ 150
 */
void setup() {
  Serial.begin(115200);
  uint8_t left = 200;
  uint8_t right = 100;
  uint8_t sum = left + right; // TODO: 300 ลงกล่องนี้ไม่พอดี
  Serial.print("sum=");
  Serial.println(sum);
  Serial.print("average=");
  Serial.println(sum / 2);
}

void loop() {}
