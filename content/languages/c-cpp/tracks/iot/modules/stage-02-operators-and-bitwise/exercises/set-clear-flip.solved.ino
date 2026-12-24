/*
 * เปิด ปิด และพลิกทีละดวง · เฉลย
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
  bits = bits | 0b1000;  // OR เปิดบิต
  show("set 3: ");
  bits = bits & ~0b0001; // AND กับมาสก์กลับด้าน ปิดบิต
  show("clear 0: ");
  bits = bits ^ 0b0010;  // XOR พลิกบิต
  show("flip 1: ");
}

void loop() {}
