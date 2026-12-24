/*
 * ไฟถนนที่กะพริบตอนโพล้เพล้
 * แสงแกว่งอยู่แถว 100 ลักซ์ เส้นแบ่งเส้นเดียวทำให้รีเลย์ดูดปล่อยไม่หยุด
 * แก้ให้มีสองเส้น: ต่ำกว่า 90 เปิด สูงกว่า 110 ปิด ช่วงตรงกลางคงสถานะเดิม
 */
const int RELAY_PIN = 16; // Active-Low
const float LUX[] = {130, 101, 99, 102, 98, 101, 99, 85, 95, 108, 120};
const int COUNT = sizeof(LUX) / sizeof(LUX[0]);

bool lampOn = false;

bool nextState(float lux, bool on) {
  return lux < 100; // TODO: ช่วง 90 ถึง 110 ต้องคืนสถานะเดิม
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
