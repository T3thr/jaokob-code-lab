/*
 * ไฟสองดวง คนละจังหวะ
 * LED1 สลับทุก 200 ms ส่วน LED2 สลับทุก 300 ms โดยไม่มีใครรอใคร
 */
const int LED1_PIN = 23;
const int LED2_PIN = 26;
unsigned long nextOne = 0;
unsigned long nextTwo = 0;
bool one = false;
bool two = false;

void report(const char *name, bool on, unsigned long now) {
  Serial.print("t=");
  Serial.print(now);
  Serial.print(name);
  Serial.println(on ? " ON" : " OFF");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED1_PIN, OUTPUT);
  pinMode(LED2_PIN, OUTPUT);
}

void loop() {
  unsigned long now = millis();
  if ((long)(now - nextOne) >= 0) {
    nextOne += 200;
    one = !one;
    digitalWrite(LED1_PIN, one);
    report(" LED1", one, now);
  }
  if ((long)(now - nextTwo) >= 0) {
    nextTwo += 300;
    two = !two;
    digitalWrite(LED2_PIN, two);
    report(" LED2", two, now);
  }
}
