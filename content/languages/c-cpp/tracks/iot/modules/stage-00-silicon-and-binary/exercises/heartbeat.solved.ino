/*
 * จังหวะหัวใจ · เฉลย
 */
const int LED_PIN = 23;

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("tup");
  delay(100);
  digitalWrite(LED_PIN, LOW);
  delay(100);
  digitalWrite(LED_PIN, HIGH);
  Serial.println("tap");
  delay(100);
  digitalWrite(LED_PIN, LOW);
  delay(700);
  Serial.print("next at ");
  Serial.println(millis());
}
