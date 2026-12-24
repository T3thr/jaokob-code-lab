/*
 * เปิด ปิด และพลิกทีละดวง
 * แก้เฉพาะบิตที่ต้องการ ดวงอื่นต้องอยู่เหมือนเดิม
 */
uint8_t bits = 0b0001;

void show(const char *name) {
  digitalWrite(26, (bits & 0b0001) ? HIGH : LOW);
  digitalWrite(27, (bits & 0b0010) ? HIGH : LOW);
  digitalWrite(25, (bits & 0b0100) ? HIGH : LOW);
  digitalWrite(33, (bits & 0b1000) ? HIGH : LOW);
  Serial.print(name);
  Serial.println(bits, BIN);
}

void setup() {
  Serial.begin(115200);
  pinMode(26, OUTPUT);
  pinMode(27, OUTPUT);
  pinMode(25, OUTPUT);
  pinMode(33, OUTPUT);
  bits = 0b1000; // TODO 1: เปิดบิต 3 โดยบิต 0 ยังติดอยู่
  show("set 3: ");
  bits = 0;      // TODO 2: ปิดบิต 0 โดยบิต 3 ยังติดอยู่
  show("clear 0: ");
  bits = 0b0010; // TODO 3: พลิกบิต 1 โดยดวงอื่นไม่เปลี่ยน
  show("flip 1: ");
}

void loop() {}
