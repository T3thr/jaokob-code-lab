/*
 * ป้าย D0 ถึง D8 บน NodeMCU V.3 คือ GPIO เบอร์อะไร
 * คนส่วนใหญ่เดาว่า D5 คือ GPIO 5 ลองรันดูก่อน แล้วแก้ให้บอร์ดเป็นคนตอบ
 */
// TODO: เปลี่ยนตัวเลขที่เดาไว้ให้เป็นชื่อป้าย D0, D1, ... D8
int pins[] = {0, 1, 2, 3, 4, 5, 6, 7, 8};

void setup() {
  Serial.begin(9600);
  for (int i = 0; i < 9; i++) {
    Serial.print("D");
    Serial.print(i);
    Serial.print(" = GPIO ");
    Serial.println(pins[i]);
  }
}

void loop() {}
