/*
 * แกะเลข 1000 ออกเป็นสองไบต์
 * ESP32 วางไบต์ล่างก่อน บรรทัดแรกจึงต้องเป็น E8
 */
void setup() {
  Serial.begin(115200);
  int value = 1000;
  int low = value / 256;  // TODO: ไบต์ล่างคือเศษหรือผลหาร
  int high = value % 256;
  Serial.print("byte 0 = ");
  Serial.println(low, HEX);
  Serial.print("byte 1 = ");
  Serial.println(high, HEX);
  Serial.print("back = ");
  Serial.println(high * 256 + low);
}

void loop() {}
