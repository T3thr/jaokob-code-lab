/*
 * ตารางที่เก็บฟังก์ชัน · เฉลย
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
    {'0', lampOff},
};
const int KEY_COUNT = sizeof(KEYS) / sizeof(KEYS[0]);

void press(char key) {
  for (int i = 0; i < KEY_COUNT; i++) {
    if (KEYS[i].key == key) {
      KEYS[i].run(); // แต่ละแถวพกงานของตัวเองมาด้วย
      return;
    }
  }
  Serial.println("unknown");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED2_PIN, OUTPUT);
}

void loop() {
  if (Serial.available() > 0) press(Serial.read());
}
