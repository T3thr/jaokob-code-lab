const int LED_PIN = 23;
const int BTN_PIN = 4;
bool stopped = false;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BTN_PIN, INPUT_PULLUP);
  digitalWrite(LED_PIN, HIGH);
  Serial.println("RUN");
}

void loop() {
  delay(5000);
  if (!stopped && digitalRead(BTN_PIN) == LOW) {
    stopped = true;
    digitalWrite(LED_PIN, LOW);
    Serial.println("STOP OK");
  }
}
