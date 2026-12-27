const int STATUS_PIN = 23;

void setup() {
  Serial.begin(115200);
  pinMode(STATUS_PIN, OUTPUT);
  digitalWrite(STATUS_PIN, HIGH);
  Serial.println("STATUS PIN 23 HIGH");
}

void loop() {}
