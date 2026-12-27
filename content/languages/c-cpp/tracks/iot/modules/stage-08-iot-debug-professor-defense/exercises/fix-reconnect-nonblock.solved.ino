const int LED_PIN = 23;
const int BTN_PIN = 4;
unsigned long nextRetry = 0;
bool stopped = false;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BTN_PIN, INPUT_PULLUP);
  digitalWrite(LED_PIN, HIGH);
  nextRetry = millis() + 5000;
  Serial.println("RUN");
}

void loop() {
  if (!stopped && digitalRead(BTN_PIN) == LOW) {
    stopped = true;
    digitalWrite(LED_PIN, LOW);
    Serial.println("STOP OK");
  }
  if ((long)(millis() - nextRetry) >= 0) {
    nextRetry += 5000;
  }
}
