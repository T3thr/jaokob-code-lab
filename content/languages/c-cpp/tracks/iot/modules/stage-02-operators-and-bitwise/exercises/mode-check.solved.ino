/*
 * เครื่องที่อยู่โหมด 2 ตลอดกาล · เฉลย
 */
int mode = 1;

void setup() {
  Serial.begin(115200);
  if (mode == 2) { // สองตัวคือถาม ค่าใน mode ไม่เปลี่ยน
    Serial.println("night");
  } else {
    Serial.println("day");
  }
  Serial.print("mode=");
  Serial.println(mode);
}

void loop() {}
