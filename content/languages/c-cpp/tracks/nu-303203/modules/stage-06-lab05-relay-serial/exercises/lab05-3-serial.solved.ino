/*
 * การทดลองที่ 5-3 · เฉลยแบบใช้ช่วงของตัวอักษร
 */
#define ON LOW
#define OFF HIGH

int relays[] = {D3, D4, D5, D6};

void setRelay(int index, int level) {
  digitalWrite(relays[index], level);
  Serial.print("Relay");
  Serial.print(index + 1);
  Serial.println(level == ON ? " = ON" : " = OFF");
}

void setup() {
  Serial.begin(9600);
  for (int i = 0; i < 4; i++) {
    pinMode(relays[i], OUTPUT);
    digitalWrite(relays[i], OFF);
  }
}

void loop() {
  if (Serial.available() > 0) {
    int key = Serial.read();
    if (key >= '1' && key <= '4') setRelay(key - '1', ON);  // '1' - '1' = 0
    if (key >= '5' && key <= '8') setRelay(key - '5', OFF);
  }
}
