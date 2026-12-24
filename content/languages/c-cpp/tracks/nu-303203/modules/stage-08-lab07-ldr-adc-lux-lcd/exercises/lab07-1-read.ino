int LDR = A0;
int data_LDR;
void setup() {
  Serial.begin(9600);
}
void loop() {
  data_LDR = analogRead(LDR);
  Serial.println(data_LDR);
  delay(500);
}
