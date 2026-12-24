/*
 * การทดลองที่ 5-3: แป้น 1 ถึง 4 เปิดรีเลย์ แป้น 5 ถึง 8 ปิดรีเลย์
 * สมุดเขียน if แปดก้อน ตอนนี้มีแค่ของรีเลย์ 1
 */
#define ON LOW
#define OFF HIGH

char buff;
int relays[] = {D3, D4, D5, D6};

void setup() {
  Serial.begin(9600);
  for (int i = 0; i < 4; i++) {
    pinMode(relays[i], OUTPUT);
    digitalWrite(relays[i], OFF);
  }
}

void loop() {
  buff = Serial.read();
  if (buff == '1') {
    digitalWrite(relays[0], ON);
    Serial.println("Relay1 = ON");
  }
  if (buff == '5') {
    digitalWrite(relays[0], OFF);
    Serial.println("Relay1 = OFF");
  }
  // TODO: เพิ่มแป้น 2, 3, 4 และ 6, 7, 8
  //       จะเขียน if ต่อแบบสมุด หรือใช้ buff >= '1' && buff <= '4' ก็ได้
}
