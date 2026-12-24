/*
 * ฝากเบอร์ ไม่ใช่โทรออก · เฉลย
 */
void (*onDone)(int) = NULL;

void printDone(int job) {
  Serial.print("done ");
  Serial.println(job);
}

void setup() {
  Serial.begin(115200);
  onDone = printDone; // ชื่อเฉย ๆ คือที่อยู่ของฟังก์ชัน
  onDone(1);
  onDone(2);
}

void loop() {}
