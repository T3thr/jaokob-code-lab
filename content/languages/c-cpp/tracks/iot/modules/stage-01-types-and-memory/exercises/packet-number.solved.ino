/*
 * เลขแพ็กเก็ตที่ห้ามเป็นศูนย์ · เฉลย
 */
const int LIMIT = 3;
int packetId = 0;

void setup() {
  Serial.begin(115200);
}

void loop() {
  packetId = packetId % LIMIT + 1; // หาเศษก่อน แล้วบวกหนึ่ง จึงได้ 1 ถึง LIMIT
  Serial.print("id=");
  Serial.println(packetId);
  delay(1000);
}
