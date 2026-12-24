/*
 * การทดลองที่ 6-2: analogWrite ไล่ความเร็วจาก 0 ถึง 1023
 * เติมสูตรแรงดันเฉลี่ยที่ขา ENA ตอนนี้ได้ 0.00 เกือบทุกแถว
 */
int ENA = D3;
int IN1 = D5;
int IN2 = D6;

void setup() {
  Serial.begin(9600);
  pinMode(ENA, OUTPUT);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
}

void loop() {
  for (int speed = 0; speed < 1024; speed += 341) {
    digitalWrite(IN1, HIGH);
    digitalWrite(IN2, LOW);
    analogWrite(ENA, speed);
    float volts = speed / 1023 * 3.3; // TODO: ทำไมเศษหายไปก่อนได้คูณ
    Serial.print("speed=");
    Serial.print(speed);
    Serial.print(" avg=");
    Serial.print(volts);
    Serial.println(" V");
    delay(10);
  }
}
