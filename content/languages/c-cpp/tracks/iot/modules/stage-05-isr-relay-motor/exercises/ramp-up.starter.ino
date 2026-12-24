/*
 * เร่งให้ถึงค่าสูงสุดจริง
 * PWM 10 บิตสูงสุดคือ 1023 แต่บวกทีละ 255 แล้วไปจบที่ 1020
 */
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  if (!ledcAttach(ENA_PIN, 5000, 10)) Serial.println("PWM setup failed");
  digitalWrite(IN1_PIN, HIGH);
  digitalWrite(IN2_PIN, LOW);
  int top = 0;
  for (int duty = 0; duty <= 1023; duty += 255) { // TODO: 1023 = 3 × 11 × 31 เลือกก้าวที่ลงตัว
    ledcWrite(ENA_PIN, duty);
    top = duty;
    delay(20);
  }
  Serial.print("top=");
  Serial.println(top);
}

void loop() {}
