/*
 * แกะเลข 1000 ออกเป็นสองไบต์ · เฉลย
 */
void setup() {
  Serial.begin(115200);
  int value = 1000;
  int low = value % 256;  // เศษ 232 = 0xE8 อยู่ที่ที่อยู่ต่ำสุด
  int high = value / 256; // ผลหาร 3
  Serial.print("byte 0 = ");
  Serial.println(low, HEX);
  Serial.print("byte 1 = ");
  Serial.println(high, HEX);
  Serial.print("back = ");
  Serial.println(high * 256 + low);
}

void loop() {}
