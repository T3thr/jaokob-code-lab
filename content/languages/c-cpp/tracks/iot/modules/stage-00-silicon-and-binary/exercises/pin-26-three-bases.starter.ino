/*
 * เลขขา 26 สามหน้าตา
 * ลองแปลงบนกระดาษก่อน แล้วให้บอร์ดตรวจให้
 */
const int LED2_PIN = 26;

void setup() {
  Serial.begin(115200);
  Serial.print("GPIO ");
  Serial.print(LED2_PIN);
  Serial.print(" = 0b");
  // TODO 1: พิมพ์เป็นฐานสอง
  Serial.print(LED2_PIN);
  Serial.print(" = 0x");
  // TODO 2: พิมพ์เป็นฐานสิบหก
  Serial.println(LED2_PIN);
}

void loop() {}
