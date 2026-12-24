/*
 * เลขขา 26 สามหน้าตา · เฉลย
 */
const int LED2_PIN = 26;

void setup() {
  Serial.begin(115200);
  Serial.print("GPIO ");
  Serial.print(LED2_PIN);
  Serial.print(" = 0b");
  Serial.print(LED2_PIN, BIN); // 16 + 8 + 2
  Serial.print(" = 0x");
  Serial.println(LED2_PIN, HEX); // 1 × 16 + 10
}

void loop() {}
