/*
 * analogWrite ในสมุด เขียนด้วย LEDC บน ESP32 · เฉลย
 */
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

void setSpeed(int percent) {
  int duty = map(percent, 0, 100, 0, 1023);
  ledcWrite(ENA_PIN, duty);
  Serial.print(percent);
  Serial.print("% duty=");
  Serial.println(duty);
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  ledcAttach(ENA_PIN, 5000, 10); // 10 บิตนับได้ 0 ถึง 1023
  digitalWrite(IN1_PIN, HIGH);
  digitalWrite(IN2_PIN, LOW);
  setSpeed(100);
  delay(2000);
  setSpeed(50);
}

void loop() {}
