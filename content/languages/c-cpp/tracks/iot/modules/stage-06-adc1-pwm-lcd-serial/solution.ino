/*
 * Stage 6 · ADC1 + PWM + จอ I2C LCD: พัดลมที่ปรับด้วย POT-1 และมิเตอร์แสงจาก LDR · เฉลย
 * Track iot · executionProfile arduino-esp32 · Bench Tier 2 (circuits/tier2-actuators-lcd.diagram.json)
 *
 * ทุก 500 ms: อ่าน GPIO 34 กับ 35 → แปลงหน่วย → ขับมอเตอร์ → เขียนจอ → รายงาน Serial
 * ใช้เฉพาะขา ADC1 จึงยังอ่านได้ตามปกติเมื่อเปิด Wi-Fi ใน Stage 7
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

#define LCD_ADDRESS 0x27 // บางโมดูลเป็น 0x3F

const int POT_PIN = 34; // ADC1_CH6 รับเข้าอย่างเดียว
const int LDR_PIN = 35; // ADC1_CH7 ยิ่งสว่าง ค่ายิ่งต่ำ
const int SDA_PIN = 21; // บัส I2C ดึงขึ้น 3.3 V เท่านั้น
const int SCL_PIN = 22;
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

const int ADC_MAX = 4095; // 12 บิต
const int SAMPLES = 8;    // เฉลี่ย 8 ครั้งเพื่อลดสัญญาณรบกวน
const unsigned long REPORT_MS = 500;

LiquidCrystal_I2C lcd(LCD_ADDRESS, 16, 2);
unsigned long nextAt = 0;

int readAverage(int pin) {
  long sum = 0;
  for (int i = 0; i < SAMPLES; i++) sum += analogRead(pin);
  return sum / SAMPLES;
}

// พิมพ์เลข 0 ถึง 100 ชิดขวาในช่องกว้าง 3 ตัว เลขเก่าจึงไม่ค้างบนจอ
void lcdPercent(int column, int row, int percent) {
  lcd.setCursor(column, row);
  if (percent < 100) lcd.print(" ");
  if (percent < 10) lcd.print(" ");
  lcd.print(percent);
  lcd.print("%");
}

void setup() {
  Serial.begin(115200);
  pinMode(IN1_PIN, OUTPUT);
  pinMode(IN2_PIN, OUTPUT);
  if (!ledcAttach(ENA_PIN, 5000, 8)) Serial.println("PWM setup failed");
  digitalWrite(IN1_PIN, HIGH); // พัดลมหมุนทิศเดียว
  digitalWrite(IN2_PIN, LOW);

  Wire.begin(SDA_PIN, SCL_PIN);
  Wire.beginTransmission(LCD_ADDRESS);
  bool found = Wire.endTransmission() == 0; // 0 = มีอุปกรณ์ตอบ ACK
  Serial.println(found ? "LCD 0x27 OK" : "LCD not found");
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Light");
  lcd.setCursor(0, 1);
  lcd.print("Fan");
  nextAt = millis();
}

void loop() {
  if ((long)(millis() - nextAt) < 0) return; // ยังไม่ถึงเวลานัด
  nextAt += REPORT_MS;

  int potRaw = readAverage(POT_PIN);
  int ldrRaw = readAverage(LDR_PIN);
  float volts = potRaw * 3.3 / ADC_MAX;
  int duty = map(potRaw, 0, ADC_MAX, 0, 255);
  int fanPercent = map(potRaw, 0, ADC_MAX, 0, 100);
  int lightPercent = map(ldrRaw, 0, ADC_MAX, 100, 0); // กลับทิศ: ค่าต่ำ = สว่าง

  ledcWrite(ENA_PIN, duty);
  lcdPercent(6, 0, lightPercent);
  lcdPercent(6, 1, fanPercent);

  Serial.print("pot=");
  Serial.print(potRaw);
  Serial.print(" V=");
  Serial.print(volts, 2);
  Serial.print(" duty=");
  Serial.print(duty);
  Serial.print(" ldr=");
  Serial.print(ldrRaw);
  Serial.print(" light=");
  Serial.print(lightPercent);
  Serial.println("%");
}
