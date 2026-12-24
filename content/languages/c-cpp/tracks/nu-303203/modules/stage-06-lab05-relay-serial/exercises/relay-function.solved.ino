/*
 * ฟังก์ชันเดียวคุมรีเลย์ทั้งสี่ตัว · เฉลย
 */
int relays[] = {D3, D4, D5, D6};

void setRelay(int number, bool on) { // number นับจาก 1 เหมือนป้ายบนโมดูล
  digitalWrite(relays[number - 1], on ? LOW : HIGH);
  Serial.print("Relay");
  Serial.print(number);
  Serial.println(on ? " = ON" : " = OFF");
}

void setup() {
  Serial.begin(9600);
  for (int i = 0; i < 4; i++) {
    pinMode(relays[i], OUTPUT);
  }
  for (int number = 1; number <= 4; number++) {
    setRelay(number, number % 2 == 1);
  }
}

void loop() {}
