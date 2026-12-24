/*
 * แพ็กเก็ตที่เล็กลงโดยไม่ตัดอะไรทิ้ง · เฉลย
 */
typedef struct Status {
  int visitors; // ไบต์ 0 ถึง 3
  bool online;  // ไบต์ 4
  bool alarm;   // ไบต์ 5 แล้วเติมท้ายอีก 2
} Status;

void setup() {
  Serial.begin(115200);
  Serial.print("size=");
  Serial.println(sizeof(Status));
}

void loop() {}
