/*
 * นับครั้งที่กด ไม่ใช่นับรอบ
 * กดค้าง 100 ms ครั้งเดียว ต้องได้ count=1 บรรทัดเดียว
 */
const int BUTTON_PIN = 4;
bool lastPressed = false;
int count = 0;

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
}

void loop() {
  bool pressed = !digitalRead(BUTTON_PIN);
  if (pressed) { // TODO: นับเฉพาะจังหวะที่เพิ่งเปลี่ยนจากปล่อยเป็นกด
    count++;
    Serial.print("count=");
    Serial.println(count);
  }
}
