/*
 * เร่งแล้วผ่อนทั้งสองทิศ
 * เร่งจาก 0 ถึง 1023 ผ่อนกลับถึง 0 แล้วค่อยกลับทิศ มอเตอร์จะได้หยุดก่อนเปลี่ยนทาง
 */
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18; // ถอดจัมเปอร์ ENA บนโมดูลก่อน

void ramp(int in1, int in2, const char *name) {
  digitalWrite(IN1_PIN, in1);
  digitalWrite(IN2_PIN, in2);
  int duty = 0;
  // TODO 1: เร่งทีละ 33 จนถึง 1023 หน่วงก้าวละ 20 ms
  Serial.print(name);
  Serial.print(" top=");
  Serial.print(duty);
  // TODO 2: ผ่อนทีละ 33 จนเหลือ 0
  Serial.print(" end=");
  Serial.println(duty);
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  if (!ledcAttach(ENA_PIN, 5000, 10)) Serial.println("PWM setup failed");
}

void loop() {
  ramp(HIGH, LOW, "CW");
  ramp(LOW, HIGH, "CCW");
}
