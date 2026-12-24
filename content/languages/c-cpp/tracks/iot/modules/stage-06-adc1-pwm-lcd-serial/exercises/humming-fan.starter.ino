/*
 * พัดลมที่ครางแต่ไม่หมุน
 * duty ต่ำกว่า 60 แรงไม่พอหมุน ให้ปิดไปเลยแทนที่จะปล่อยให้คราง
 */
const int POT_PIN = 34;
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;
const int MIN_DUTY = 60;

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  if (!ledcAttach(ENA_PIN, 5000, 8)) Serial.println("PWM setup failed");
  digitalWrite(IN1_PIN, HIGH);
  digitalWrite(IN2_PIN, LOW);
}

void loop() {
  int duty = map(analogRead(POT_PIN), 0, 4095, 0, 255);
  // TODO: ถ้า duty น้อยกว่า MIN_DUTY ให้เป็น 0
  ledcWrite(ENA_PIN, duty);
  Serial.print("duty=");
  Serial.println(duty);
  delay(500);
}
