/*
 * Stage 5 · ปุ่มแบบ Interrupt + รีเลย์ Active-Low + มอเตอร์ผ่าน L298N · เฉลย
 * Track iot · executionProfile arduino-esp32 · Bench Tier 2 (circuits/tier2-actuators-lcd.diagram.json)
 *
 * หมุนวนตาม Lab06-1: CW 2 วินาที → พัก 0.5 วินาที → CCW 2 วินาที → พัก 0.5 วินาที
 * กด BTN1 ระหว่างทำงาน: หยุดทุกอย่างทันที กดอีกครั้ง: เริ่มรอบใหม่
 * ถ้ากด BTN1 ค้างตอนเปิดเครื่อง จะไม่เริ่มเอง
 * ไม่มี delay() ใน loop() ปุ่มหยุดจึงตอบสนองได้ตลอด
 *
 * เครื่องจำลอง (E3) เรียก onPress() ให้ทุกครั้งที่ขา 4 มีขอบขาลงใน pinEvents ส่วน loop() ยังอ่านระดับขาเอง
 * ไว้ดูกรณีขาค้าง LOW ที่ไม่มีขอบให้ ISR จับ ถ้าสองทางเห็นการกดเดียวกัน LOCKOUT_MS 50 ms จะทิ้งครั้งที่ซ้ำ
 * บนบอร์ดจริงให้ลบทางสำรองใน loop() ถ้าบูตนานกว่า 50 ms ปุ่มที่ค้างตั้งแต่เปิดเครื่องจะกลายเป็นการสั่งเริ่ม
 */
const int BUTTON_PIN = 4; // BTN1 ลง GND (Active-Low)
const int RELAY_PIN = 16; // IN ของโมดูลรีเลย์แบบ Opto
const int IN1_PIN = 17;   // L298N ทิศทาง
const int IN2_PIN = 19;
const int ENA_PIN = 18;   // L298N ความเร็วด้วย PWM

const int RELAY_ON = LOW; // Active-Low: LOW ทำให้ LED ในออปโตคัปเปลอร์ติด
const int RELAY_OFF = HIGH;
const int PWM_HZ = 5000;
const int PWM_BITS = 8; // duty 0 ถึง 255
const unsigned long LOCKOUT_MS = 50; // ไม่รับขอบใหม่ใน 50 ms
const unsigned long SETTLE_MS = 20;  // รอให้หน้าสัมผัสนิ่งแล้วค่อยเชื่อ

struct Step {
  const char *name;
  int in1;
  int in2;
  int duty;
  unsigned long ms;
};
const struct Step STEPS[] = {
    {"CW", HIGH, LOW, 128, 2000},
    {"STOP", LOW, LOW, 0, 500}, // พักก่อนกลับทิศ กระแสกระชากจะต่ำลง
    {"CCW", LOW, HIGH, 191, 2000},
    {"STOP", LOW, LOW, 0, 500},
};
const int STEP_COUNT = sizeof(STEPS) / sizeof(STEPS[0]);
const int IDLE = -1;

volatile bool pressed = false;           // ISR เขียน loop() อ่าน
volatile unsigned long lastEdgeMs = 0;   // ขอบล่าสุดที่รับ
int stepIndex = IDLE;
unsigned long stepStartMs = 0;
int lastLevel = HIGH;

void IRAM_ATTR onPress() { // สั้นที่สุด: อ่านเวลา กรอง ตั้งธง
  unsigned long now = millis();
  if (now - lastEdgeMs >= LOCKOUT_MS) {
    lastEdgeMs = now;
    pressed = true;
  }
}

void report(const char *what) {
  Serial.print("t=");
  Serial.print(millis());
  Serial.print(" ");
  Serial.println(what);
}

void startStep(int index) {
  stepIndex = index;
  stepStartMs = millis();
  digitalWrite(IN1_PIN, STEPS[index].in1);
  digitalWrite(IN2_PIN, STEPS[index].in2);
  ledcWrite(ENA_PIN, STEPS[index].duty);
  report(STEPS[index].name);
}

void startAll() {
  digitalWrite(RELAY_PIN, RELAY_ON);
  report("START relay=ON");
  startStep(0);
}

void stopAll(const char *why) {
  ledcWrite(ENA_PIN, 0); // หยุดมอเตอร์ก่อน แล้วค่อยปล่อยรีเลย์
  digitalWrite(IN1_PIN, LOW);
  digitalWrite(IN2_PIN, LOW);
  digitalWrite(RELAY_PIN, RELAY_OFF);
  stepIndex = IDLE;
  report(why);
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, RELAY_OFF); // ตามหลัง pinMode ทันที รีเลย์จะได้ไม่ดูดค้าง
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  if (!ledcAttach(ENA_PIN, PWM_HZ, PWM_BITS)) {
    Serial.println("PWM setup failed");
  }
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(BUTTON_PIN), onPress, FALLING);
  if (digitalRead(BUTTON_PIN) == LOW) {
    report("BUTTON HELD relay=OFF"); // ปุ่มหยุดค้างอยู่ ห้ามเริ่ม
  } else {
    startAll();
  }
}

void loop() {
  int level = digitalRead(BUTTON_PIN); // ทางสำรอง: ขาค้าง LOW ไม่มีขอบให้ ISR จับ
  if (lastLevel == HIGH && level == LOW) onPress();
  lastLevel = level;

  if (pressed) {
    unsigned long edge = lastEdgeMs; // จดเวลาขอบก่อน แล้วค่อยถามนาฬิกา ผลลบจึงไม่ติดลบ
    if (millis() - edge >= SETTLE_MS) {
      pressed = false;
      if (digitalRead(BUTTON_PIN) == LOW) { // ยังกดอยู่จริง ไม่ใช่สัญญาณรบกวนหรือการกระเด้งตอนปล่อย
        if (stepIndex == IDLE) {
          startAll();
        } else {
          stopAll("BUTTON STOP relay=OFF");
        }
      }
    }
  }

  if (stepIndex != IDLE && millis() - stepStartMs >= STEPS[stepIndex].ms) {
    startStep((stepIndex + 1) % STEP_COUNT); // แถวสุดท้ายวนกลับแถวแรก
  }
}
