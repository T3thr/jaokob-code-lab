/*
 * ไล่ทดสอบไฟสี่ดวง · เฉลย
 */
const int LED_PINS[4] = {26, 27, 25, 33};

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 4; i++) { // i เป็น 0, 1, 2, 3 ครบสี่รอบพอดี
    pinMode(LED_PINS[i], OUTPUT);
    digitalWrite(LED_PINS[i], HIGH);
    Serial.print("test GPIO ");
    Serial.println(LED_PINS[i]);
  }
}

void loop() {}
