const int STATUS_PIN = 12;

void setup() {
  Serial.begin(115200);
  pinMode(STATUS_PIN, OUTPUT);
  digitalWrite(STATUS_PIN, HIGH);
  Serial.println("STATUS PIN 12 HIGH");
}

void loop() {}
