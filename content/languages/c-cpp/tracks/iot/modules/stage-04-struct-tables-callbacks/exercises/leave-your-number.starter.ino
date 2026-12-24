/*
 * ฝากเบอร์ ไม่ใช่โทรออก
 * คอมไพล์ไม่ผ่าน อ่านข้อความจากตัวแปลภาษาแล้วแก้หนึ่งบรรทัด
 */
void (*onDone)(int) = NULL;

void printDone(int job) {
  Serial.print("done ");
  Serial.println(job);
}

void setup() {
  Serial.begin(115200);
  onDone = printDone(); // TODO: วงเล็บแปลว่าเรียกเดี๋ยวนี้
  onDone(1);
  onDone(2);
}

void loop() {}
