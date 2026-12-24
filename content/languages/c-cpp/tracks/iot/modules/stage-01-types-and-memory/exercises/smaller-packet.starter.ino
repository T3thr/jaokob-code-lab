/*
 * แพ็กเก็ตที่เล็กลงโดยไม่ตัดอะไรทิ้ง
 * ฟิลด์จริงรวม 6 ไบต์ แต่ก้อนนี้ยาว 12 ลองสลับลำดับฟิลด์
 */
typedef struct Status {
  bool online;  // TODO: ให้ของชิ้นใหญ่มาก่อน
  int visitors;
  bool alarm;
} Status;

void setup() {
  Serial.begin(115200);
  Serial.print("size=");
  Serial.println(sizeof(Status));
}

void loop() {}
