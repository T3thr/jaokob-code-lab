/*
 * ISR ที่ทำงานเกินหน้าที่
 * พิมพ์ใน ISR บอร์ดจำลองยอมให้ผ่าน แต่บอร์ดจริงอาจรีเซ็ต ย้ายงานพิมพ์ไปไว้ใน loop()
 */
const int BUTTON_PIN = 4;
volatile bool pressed = false;

void IRAM_ATTR onPress() {
  Serial.println("ISR prints"); // TODO: ตรงนี้ควรทำแค่ตั้งธง
}

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(BUTTON_PIN), onPress, FALLING);
}

void loop() {
  // TODO: เห็นธงแล้วล้างธง จากนั้นค่อยพิมพ์ "loop prints"
}
