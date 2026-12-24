/*
 * สามสิบวันมีกี่มิลลิวินาที
 * เลขที่พิมพ์ออกมาดูถูกต้อง แต่ตัวแปลภาษายังเตือน อ่านแล้วแก้ที่ต้นทาง
 */
void setup() {
  Serial.begin(115200);
  // TODO: ตัวคูณทุกตัวเป็น int ผลจึงล้นก่อนได้เก็บ
  uint32_t month = 1000 * 60 * 60 * 24 * 30;
  Serial.print("30 days = ");
  Serial.print(month);
  Serial.println(" ms");
}

void loop() {}
