/*
 * การทดลองที่ 6-2 แรงดันเฉลี่ยของ PWM · เฉลย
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
    float volts = speed * 3.3 / 1023; // คูณ 3.3 ก่อน ผลจึงเป็นทศนิยมตลอดทาง
    Serial.print("speed=");
    Serial.print(speed);
    Serial.print(" avg=");
    Serial.print(volts);
    Serial.println(" V");
    delay(10);
  }
}
