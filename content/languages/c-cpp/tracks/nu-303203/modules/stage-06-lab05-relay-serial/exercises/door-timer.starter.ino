/*
 * กลอนประตูไฟฟ้า: กดแป้น 1 แล้วปลดกลอน 2 วินาที จากนั้นล็อกเอง
 * ถ้ากดซ้ำระหว่างที่ปลดอยู่ ให้เริ่มนับ 2 วินาทีใหม่ จึงใช้ delay(2000) ไม่ได้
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
    // TODO 1: จดเวลาไว้ใน openedAt ทุกครั้งที่กด แล้วปลดกลอนและ report("OPEN") ถ้ายังไม่ได้ปลด
  }
  // TODO 2: ถ้าปลดอยู่และผ่านมาครบ OPEN_MS ให้ล็อก แล้ว report("LOCKED")
}
