/*
 * เร่งแล้วผ่อนทั้งสองทิศ · เฉลย
 */
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18; // ถอดจัมเปอร์ ENA บนโมดูลก่อน

void ramp(int in1, int in2, const char *name) {
  digitalWrite(IN1_PIN, in1);
  digitalWrite(IN2_PIN, in2);
  int duty = 0;
  while (duty < 1023) {
    duty += 33; // 33 × 31 = 1023 พอดี
    ledcWrite(ENA_PIN, duty);
    delay(20);
  }
  Serial.print(name);
  Serial.print(" top=");
  Serial.print(duty);
  while (duty > 0) {
    duty -= 33;
    ledcWrite(ENA_PIN, duty);
    delay(20);
  }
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
