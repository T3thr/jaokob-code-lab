/*
 * เครื่องนับคนที่วนกลับศูนย์ · เฉลย
 */
uint16_t people = 254; // 2 ไบต์ เก็บได้ถึง 65535

void setup() {
  Serial.begin(115200);
}

void loop() {
  people = people + 1;
  Serial.print("people=");
  Serial.println(people);
  delay(1000);
}
