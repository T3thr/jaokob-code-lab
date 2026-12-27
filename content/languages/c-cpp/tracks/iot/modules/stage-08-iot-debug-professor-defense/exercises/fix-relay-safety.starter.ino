const int RELAY_PIN = 16;
const int SOIL_PIN = 34;

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  int pct = map(analogRead(SOIL_PIN), 0, 4095, 0, 100);
  Serial.println("SOIL=" + String(pct) + "%");
  if (pct < 30) {
    digitalWrite(RELAY_PIN, HIGH);
    Serial.println("PUMP=ON");
  } else {
    digitalWrite(RELAY_PIN, LOW);
    Serial.println("PUMP=OFF");
  }
}

void loop() {}
