/*
 * Stage 0 · Silicon & Binary: LED1 ผ่าน 220 Ω บน GPIO 23 · เฉลย
 * Track iot · executionProfile arduino-esp32 · Bench Tier 1 (circuits/tier1-led-btn.diagram.json)
 *
 * setup() รันครั้งเดียวหลังรีเซ็ต: เปิด Serial, ตั้งขาเป็นเอาต์พุต, รายงานเลขฐานและกระแส LED
 * loop() รันซ้ำไม่รู้จบ: บิต 1 (3.3 V) ครึ่งวินาที สลับบิต 0 (0 V) ครึ่งวินาที
 */
const int LED_PIN = 23;   // LED1 + ตัวต้านทาน 220 Ω (แดง-แดง-น้ำตาล-ทอง) ลง GND
const int BLINK_MS = 500; // ครึ่งคาบการกะพริบ หน่วยมิลลิวินาที

void setup() {
  Serial.begin(115200);     // เปิด UART0 ที่ 115200 บิตต่อวินาที
  pinMode(LED_PIN, OUTPUT); // เปิดวงจรขับเอาต์พุตของขา 23 ก่อนสั่ง HIGH/LOW เสมอ

  // เลขจำนวนเดียวกัน 3 หน้าตา: ฐานสิบ ฐานสอง และฐานสิบหก
  Serial.print("GPIO ");
  Serial.print(LED_PIN);
  Serial.print(" = 0b");
  Serial.print(LED_PIN, BIN);
  Serial.print(" = 0x");
  Serial.println(LED_PIN, HEX);

  // กฎของโอห์มกับวงจรอนุกรม: I = (แรงดันขา - แรงดันตกคร่อม LED) / R
  float currentMa = (3.3 - 2.0) / 220.0 * 1000.0;
  Serial.print("I = (3.3 - 2.0) / 220 = ");
  Serial.print(currentMa); // Serial.print(float) แสดงทศนิยม 2 ตำแหน่งเป็นค่าเริ่มต้น
  Serial.println(" mA");
}

void loop() {
  digitalWrite(LED_PIN, HIGH); // บิต 1 → ขาได้ 3.3 V → กระแสไหลผ่าน LED
  Serial.println("1 HIGH 3.3V");
  delay(BLINK_MS);
  digitalWrite(LED_PIN, LOW); // บิต 0 → ขาเป็น 0 V → ไม่มีกระแส
  Serial.println("0 LOW 0V");
  delay(BLINK_MS);
}
