const int LED_PIN = 23;

unsigned long backoffMs(int attempts) {
  int shift = attempts - 1;
  if (shift < 0) shift = 0;
  if (shift > 3) shift = 3;
  return 1000UL << shift;
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, HIGH);
  for (int i = 1; i <= 5; i++) {
    Serial.println(backoffMs(i));
  }
}

void loop() {}
