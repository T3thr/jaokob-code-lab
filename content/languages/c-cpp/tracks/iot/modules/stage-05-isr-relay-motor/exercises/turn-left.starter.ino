/*
 * สั่งให้หมุนทวนเข็ม
 * ENA ทำงานแล้ว แต่ IN1 กับ IN2 เท่ากัน มอเตอร์จึงเบรกอยู่กับที่
 */
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  if (!ledcAttach(ENA_PIN, 5000, 8)) Serial.println("PWM setup failed");
  digitalWrite(IN1_PIN, HIGH); // TODO: เปิดตารางทิศของ L298N แล้วแก้
  digitalWrite(IN2_PIN, HIGH);
  ledcWrite(ENA_PIN, 191);
  Serial.println("CCW 75%");
}

void loop() {}
