/*
 * Stage 5 · Interrupt + รีเลย์ + มอเตอร์ · โค้ดตั้งต้น
 * Track iot · executionProfile arduino-esp32
 * วงจร: circuits/tier2-actuators-lcd.diagram.json
 *
 * กดรันได้ทันที แต่มอเตอร์หมุนทางเดียวไม่ยอมพัก
 * และกด BTN1 ค้างแล้วรีเลย์ก็ยังไม่ปล่อย
 */
const int BUTTON_PIN = 4;
const int RELAY_PIN = 16;
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

const int RELAY_ON = LOW; // โมดูลนี้เป็น Active-Low
const int RELAY_OFF = HIGH;
const int PWM_HZ = 5000;
const int PWM_BITS = 8;
const unsigned long LOCKOUT_MS = 50;
const unsigned long SETTLE_MS = 20;

struct Step {
  const char *name;
  int in1;
  int in2;
  int duty;
  unsigned long ms;
};
// TODO 1: เติมอีก 3 แถวต่อท้าย
//   "STOP" LOW  LOW  duty 0   นาน 500
//   "CCW"  LOW  HIGH duty 191 นาน 2000
//   "STOP" อีกครั้ง ก่อนวนกลับไป CW
const struct Step STEPS[] = {
    {"CW", HIGH, LOW, 128, 2000},
};
const int STEP_COUNT = sizeof(STEPS) / sizeof(STEPS[0]);
const int IDLE = -1;

volatile bool pressed = false;
volatile unsigned long lastEdgeMs = 0;
int stepIndex = IDLE;
unsigned long stepStartMs = 0;
int lastLevel = HIGH;

void IRAM_ATTR onPress() {
  // TODO 2: อ่าน millis() เก็บใน now
  //   ถ้า now - lastEdgeMs >= LOCKOUT_MS
  //   ให้จำเวลาลง lastEdgeMs แล้วตั้ง pressed = true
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
  // TODO 3: duty เป็น 0 ก่อน แล้ว IN1, IN2 เป็น LOW
  //   สุดท้ายปล่อยรีเลย์ด้วย RELAY_OFF
  stepIndex = IDLE;
  report(why);
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  // TODO 4: สั่ง RELAY_OFF ทันทีหลัง pinMode
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  if (!ledcAttach(ENA_PIN, PWM_HZ, PWM_BITS)) {
    Serial.println("PWM setup failed");
  }
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  // TODO 5: ผูก onPress กับขอบขาลงของปุ่ม
  //   attachInterrupt(digitalPinToInterrupt(ขา), ISR, FALLING)
  if (digitalRead(BUTTON_PIN) == LOW) {
    report("BUTTON HELD relay=OFF");
  } else {
    startAll();
  }
}

void loop() {
  // ทางสำรองเมื่อขาค้าง LOW โดยไม่มีขอบให้ ISR จับ (ซ้ำกันก็กรองด้วย 50 ms)
  int level = digitalRead(BUTTON_PIN);
  if (lastLevel == HIGH && level == LOW) onPress();
  lastLevel = level;

  if (pressed) {
    unsigned long edge = lastEdgeMs;
    if (millis() - edge >= SETTLE_MS) {
      pressed = false;
      if (digitalRead(BUTTON_PIN) == LOW) {
        if (stepIndex == IDLE) {
          startAll();
        } else {
          stopAll("BUTTON STOP relay=OFF");
        }
      }
    }
  }

  if (stepIndex != IDLE &&
      millis() - stepStartMs >= STEPS[stepIndex].ms) {
    startStep((stepIndex + 1) % STEP_COUNT);
  }
}
