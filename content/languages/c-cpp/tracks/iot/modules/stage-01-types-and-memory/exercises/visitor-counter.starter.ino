/*
 * เครื่องนับคนที่วนกลับศูนย์
 * เข้ามาแล้ว 254 คน คนถัดไปควรเป็น 255 แล้ว 256 แล้ว 257
 */
uint8_t people = 254; // TODO: เลือกชนิดที่เก็บได้เกิน 255

void setup() {
  Serial.begin(115200);
}

void loop() {
  people = people + 1;
  Serial.print("people=");
  Serial.println(people);
  delay(1000);
}
