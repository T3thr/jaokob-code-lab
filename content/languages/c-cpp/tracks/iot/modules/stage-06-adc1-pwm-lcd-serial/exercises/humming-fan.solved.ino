/*
 * พัดลมที่ครางแต่ไม่หมุน · เฉลย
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
  if (duty < MIN_DUTY) duty = 0; // ค่า 60 พอดียังหมุนได้
  ledcWrite(ENA_PIN, duty);
  Serial.print("duty=");
  Serial.println(duty);
  delay(500);
}
