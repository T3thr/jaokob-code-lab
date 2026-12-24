/*
 * เลข 5 คือไฟสองดวง
 * เปลี่ยนค่า bits เป็นเลขอื่นตั้งแต่ 0 ถึง 15 แล้วทายว่าดวงไหนติดก่อนรัน
 */
const uint8_t bits = 5; // 0b0101

void setup() {
  Serial.begin(115200);
  pinMode(26, OUTPUT);
  pinMode(27, OUTPUT);
  pinMode(25, OUTPUT);
  pinMode(33, OUTPUT);
  digitalWrite(26, (bits & 0b0001) ? HIGH : LOW);
  digitalWrite(27, (bits & 0b0010) ? HIGH : LOW);
  digitalWrite(25, (bits & 0b0100) ? HIGH : LOW);
  digitalWrite(33, (bits & 0b1000) ? HIGH : LOW);
  Serial.print("bits=");
  Serial.println(bits, BIN);
}

void loop() {}
