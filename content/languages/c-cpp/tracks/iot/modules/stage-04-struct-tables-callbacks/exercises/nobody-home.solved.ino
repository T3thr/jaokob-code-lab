/*
 * ยังไม่มีใครฝากเบอร์ · เฉลย
 */
void (*onDone)(int) = NULL;

void printDone(int job) {
  Serial.print("done ");
  Serial.println(job);
}

void finish(int job) {
  if (onDone == NULL) {
    Serial.println("nobody");
    return;
  }
  onDone(job);
}

void setup() {
  Serial.begin(115200);
  finish(1);
  onDone = printDone;
  finish(2);
}

void loop() {}
