/*
 * สั่งให้หมุนทวนเข็ม · เฉลย
 */
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  if (!ledcAttach(ENA_PIN, 5000, 8)) Serial.println("PWM setup failed");
  digitalWrite(IN1_PIN, LOW); // LOW กับ HIGH = ทวนเข็ม
  digitalWrite(IN2_PIN, HIGH);
  ledcWrite(ENA_PIN, 191); // 191 ใน 255 ≈ 75%
  Serial.println("CCW 75%");
}

void loop() {}
