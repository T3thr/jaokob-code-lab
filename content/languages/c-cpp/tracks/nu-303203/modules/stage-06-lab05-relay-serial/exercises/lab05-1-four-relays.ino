#define ON LOW
#define OFF HIGH
int Relay1 = D3;
int Relay2 = D4;
int Relay3 = D5;
int Relay4 = D6;

void setup() {
  pinMode(Relay1, OUTPUT);
  pinMode(Relay2, OUTPUT);
  pinMode(Relay3, OUTPUT);
  pinMode(Relay4, OUTPUT);
}
void loop() {
  digitalWrite(Relay1, ON);
  digitalWrite(Relay2, ON);
  digitalWrite(Relay3, ON);
  digitalWrite(Relay4, ON);
  delay(1000);
  digitalWrite(Relay1, OFF);
  digitalWrite(Relay2, OFF);
  digitalWrite(Relay3, OFF);
  digitalWrite(Relay4, OFF);
  delay(1000);
}
