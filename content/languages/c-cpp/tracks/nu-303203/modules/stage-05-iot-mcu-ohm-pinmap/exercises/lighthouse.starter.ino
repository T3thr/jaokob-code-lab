/*
 * ไฟประภาคาร: กะพริบสั้นสองครั้ง แล้วดับยาว
 * ติด 200 ms ดับ 200 ms ติด 200 ms แล้วดับ 1400 ms ครบรอบพอดี 2 วินาที
 */
const int LED_PIN = 23;

void light(int level, int ms) {
  digitalWrite(LED_PIN, level);
  Serial.print("t=");
  Serial.print(millis()); // เวลาตั้งแต่บอร์ดเริ่มทำงาน หน่วยมิลลิวินาที
  Serial.println(level == HIGH ? " on" : " off");
  delay(ms);
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  // TODO: ตอนนี้ติดยาวครั้งเดียว แก้ให้เป็นจังหวะประภาคาร
  light(HIGH, 1000);
  light(LOW, 1000);
}
