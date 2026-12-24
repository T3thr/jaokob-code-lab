/*
 * เครื่องที่อยู่โหมด 2 ตลอดกาล
 * ตั้งไว้โหมด 1 แท้ ๆ แต่ Serial บอกว่าโหมดกลางคืน
 */
int mode = 1;

void setup() {
  Serial.begin(115200);
  if (mode = 2) { // TODO: บรรทัดนี้ถาม หรือเขียนทับ
    Serial.println("night");
  } else {
    Serial.println("day");
  }
  Serial.print("mode=");
  Serial.println(mode);
}

void loop() {}
