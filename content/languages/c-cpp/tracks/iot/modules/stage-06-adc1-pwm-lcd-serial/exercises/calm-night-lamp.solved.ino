/*
 * ไฟกลางคืนที่ไม่กะพริบ · เฉลย
 */
const int RELAY_PIN = 16; // Active-Low
const int LIGHT[] = {70, 52, 48, 51, 49, 35, 45, 55, 58, 65};
const int COUNT = sizeof(LIGHT) / sizeof(LIGHT[0]);
bool lampOn = false;

bool decide(int light, bool on) {
  if (light < 40) return true;
  if (light > 60) return false;
  return on; // อยู่ระหว่างสองเส้น ไม่เปลี่ยนใจ
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, HIGH);
  int switches = 0;
  for (int i = 0; i < COUNT; i++) {
    bool next = decide(LIGHT[i], lampOn);
    if (next != lampOn) {
      lampOn = next;
      switches++;
      digitalWrite(RELAY_PIN, lampOn ? LOW : HIGH);
      Serial.print(LIGHT[i]);
      Serial.println(lampOn ? "% lamp ON" : "% lamp OFF");
    }
  }
  Serial.print("switches=");
  Serial.println(switches);
}

void loop() {}
