/*
 * พักก่อนกลับทิศ
 * ตอนนี้สลับทิศทันทีที่ 1000 ms ให้พัก 500 ms โดยตั้ง duty เป็น 0 ก่อน
 */
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

void spin(const char *name, int in1, int in2, int duty) {
  digitalWrite(IN1_PIN, in1);
  digitalWrite(IN2_PIN, in2);
  ledcWrite(ENA_PIN, duty);
  Serial.print("t=");
  Serial.print(millis());
  Serial.print(" ");
  Serial.println(name);
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  if (!ledcAttach(ENA_PIN, 5000, 8)) Serial.println("PWM setup failed");
  spin("CW", HIGH, LOW, 128);
  delay(1000);
  // TODO: เรียก spin อีกครั้งให้มอเตอร์พัก แล้วรอ 500 ms
  spin("CCW", LOW, HIGH, 128);
}

void loop() {}
