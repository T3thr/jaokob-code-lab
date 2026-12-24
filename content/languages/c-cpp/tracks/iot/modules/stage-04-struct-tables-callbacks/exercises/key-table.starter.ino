/*
 * ตารางที่เก็บฟังก์ชัน
 * แป้น 1 เปิด LED2 แป้น 0 ปิด แป้นอื่นพิมพ์ "unknown" ค้นจากตาราง ไม่ใช้ if ทีละแป้น
 */
const int LED2_PIN = 26;

void lampOn() {
  digitalWrite(LED2_PIN, HIGH);
  Serial.println("lamp ON");
}

void lampOff() {
  digitalWrite(LED2_PIN, LOW);
  Serial.println("lamp OFF");
}

struct Key {
  char key;
  void (*run)();
};
const struct Key KEYS[] = {
    {'1', lampOn},
    // TODO 1: เติมแถวของแป้น 0
};
const int KEY_COUNT = sizeof(KEYS) / sizeof(KEYS[0]);

void press(char key) {
  // TODO 2: ไล่หาแถวที่ key ตรงกัน เจอแล้วเรียก run() ของแถวนั้นแล้ว return
  Serial.println("unknown");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED2_PIN, OUTPUT);
}

void loop() {
  if (Serial.available() > 0) press(Serial.read());
}
