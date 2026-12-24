/*
 * ยังไม่มีใครฝากเบอร์
 * เรียกผ่านพอยน์เตอร์ที่เป็น NULL บอร์ดจริงจะรีเซ็ต ให้ถามก่อนโทร
 */
void (*onDone)(int) = NULL;

void printDone(int job) {
  Serial.print("done ");
  Serial.println(job);
}

void finish(int job) {
  onDone(job); // TODO: ถ้ายังเป็น NULL ให้พิมพ์ "nobody" แทน
}

void setup() {
  Serial.begin(115200);
  finish(1);
  onDone = printDone;
  finish(2);
}

void loop() {}
