/*
 * แบบฝึกหัดท้ายการทดลองที่ 6 ข้อ 2
 * แป้น 1 หมุนตามเข็ม (CW) แป้น 2 หมุนทวนเข็ม (CCW)
 */
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

void turn(const char *name, int in1, int in2) {
  digitalWrite(IN1_PIN, LOW); // พักก่อนกลับทิศทุกครั้ง
  digitalWrite(IN2_PIN, LOW);
  delay(500);
  digitalWrite(IN1_PIN, in1);
  digitalWrite(IN2_PIN, in2);
  Serial.println(name);
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  pinMode(ENA_PIN, OUTPUT);
  digitalWrite(ENA_PIN, HIGH);
}

void loop() {
  if (Serial.available() > 0) {
    int key = Serial.read();
    // TODO: แป้น 1 เรียก turn แบบ CW แป้น 2 เรียก turn แบบ CCW แป้นอื่นไม่ต้องทำอะไร
    turn("CW", HIGH, LOW);
  }
}
