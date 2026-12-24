/*
 * กลอนประตูไฟฟ้า · เฉลย
 */
const int RELAY_PIN = 16; // Active-Low
const unsigned long OPEN_MS = 2000;

bool isOpen = false;
unsigned long openedAt = 0;

void report(const char *what) {
  Serial.print("t=");
  Serial.print(millis());
  Serial.print(" ");
  Serial.println(what);
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH);
}

void loop() {
  if (Serial.available() > 0 && Serial.read() == '1') {
    openedAt = millis(); // กดซ้ำก็เริ่มนับใหม่
    if (!isOpen) {
      isOpen = true;
      digitalWrite(RELAY_PIN, LOW);
      report("OPEN");
    }
  }
  if (isOpen && millis() - openedAt >= OPEN_MS) { // ลบแบบไม่มีเครื่องหมาย รอดตอน millis() วนรอบ
    isOpen = false;
    digitalWrite(RELAY_PIN, HIGH);
    report("LOCKED");
  }
}
