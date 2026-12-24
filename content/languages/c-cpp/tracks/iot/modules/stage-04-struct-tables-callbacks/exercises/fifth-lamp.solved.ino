/*
 * ไฟดวงที่ห้า · เฉลย
 */
struct Output {
  uint8_t pin;
  const char *name;
};

const struct Output OUTPUTS[] = {
    {26, "LED2"},
    {27, "LED3"},
    {25, "LED4"},
    {33, "LED5"},
    {23, "LED1"},
};
const int OUTPUT_COUNT = sizeof(OUTPUTS) / sizeof(OUTPUTS[0]);

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < OUTPUT_COUNT; i++) {
    pinMode(OUTPUTS[i].pin, OUTPUT);
    digitalWrite(OUTPUTS[i].pin, HIGH);
  }
  Serial.print("last=");
  Serial.println(OUTPUTS[OUTPUT_COUNT - 1].name);
}

void loop() {}
