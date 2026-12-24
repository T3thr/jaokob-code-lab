/*
 * ไฟถนนที่ไม่กะพริบ ด้วยเส้นแบ่งสองเส้น · เฉลย
 */
const int RELAY_PIN = 16; // Active-Low
const float LUX[] = {130, 101, 99, 102, 98, 101, 99, 85, 95, 108, 120};
const int COUNT = sizeof(LUX) / sizeof(LUX[0]);

bool lampOn = false;

bool nextState(float lux, bool on) {
  if (lux < 90) return true;
  if (lux > 110) return false;
  return on; // อยู่ระหว่างสองเส้น ไม่เปลี่ยนใจ
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH);
  int switches = 0;
  for (int i = 0; i < COUNT; i++) {
    bool next = nextState(LUX[i], lampOn);
    if (next != lampOn) {
      lampOn = next;
      switches++;
      digitalWrite(RELAY_PIN, lampOn ? LOW : HIGH);
      Serial.print(LUX[i], 0);
      Serial.println(lampOn ? " lux lamp ON" : " lux lamp OFF");
    }
    delay(1000);
  }
  Serial.print("switched ");
  Serial.println(switches);
}

void loop() {}
