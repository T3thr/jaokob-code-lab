/*
 * เลขแพ็กเก็ตที่ห้ามเป็นศูนย์
 * ต้องได้ 1, 2, 3 แล้ววนกลับไป 1 โดย 0 สงวนไว้แปลว่ายังไม่เคยส่ง
 */
const int LIMIT = 3;
int packetId = 0;

void setup() {
  Serial.begin(115200);
}

void loop() {
  packetId = (packetId + 1) % LIMIT; // TODO: รอบที่สามได้ 0
  Serial.print("id=");
  Serial.println(packetId);
  delay(1000);
}
