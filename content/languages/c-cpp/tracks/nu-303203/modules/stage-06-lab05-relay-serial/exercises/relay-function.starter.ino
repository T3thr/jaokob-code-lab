/*
 * รวมสี่บรรทัดที่ซ้ำกันไว้ในฟังก์ชันเดียว
 * รีเลย์ 1 กับ 3 ต้องดูด ส่วน 2 กับ 4 ต้องปล่อย
 */
int relays[] = {D3, D4, D5, D6};

void setRelay(int number, bool on) { // number นับจาก 1 เหมือนป้ายบนโมดูล
  // TODO 1: หาขาจากตาราง relays ระวังว่าแถวแรกของ array คือ 0
  // TODO 2: สั่งขานั้นแบบ Active-Low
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
