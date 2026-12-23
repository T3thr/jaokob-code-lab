/*
 * Stage 6 · ADC1 + PWM + จอ I2C LCD · โค้ดตั้งต้น
 * Track iot · executionProfile arduino-esp32
 * วงจร: circuits/tier2-actuators-lcd.diagram.json
 *
 * กดรันได้ทันที แต่พัดลมไม่หมุน และจอมีแค่ป้ายชื่อ
 * ลองเลื่อน POT-1 กับ LDR แล้วรันซ้ำ
 */
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

#define LCD_ADDRESS 0x27 // บางโมดูลเป็น 0x3F

const int POT_PIN = 34;
const int LDR_PIN = 35;
const int SDA_PIN = 21;
const int SCL_PIN = 22;
const int IN1_PIN = 17;
const int IN2_PIN = 19;
const int ENA_PIN = 18;

const int ADC_MAX = 4095;
const int SAMPLES = 8;
const unsigned long REPORT_MS = 500;

LiquidCrystal_I2C lcd(LCD_ADDRESS, 16, 2);
unsigned long nextAt = 0;

int readAverage(int pin) {
  // TODO 1: อ่าน SAMPLES ครั้ง รวมใน long แล้วหารเฉลี่ย
  return analogRead(pin);
}

// พิมพ์ 0 ถึง 100 ชิดขวาในช่องกว้าง 3 ตัว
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
  if (!ledcAttach(ENA_PIN, 5000, 8)) {
    Serial.println("PWM setup failed");
  }
  // TODO 2: ให้พัดลมหมุนตามเข็ม IN1 HIGH, IN2 LOW

  Wire.begin(SDA_PIN, SCL_PIN);
  Wire.beginTransmission(LCD_ADDRESS);
  bool found = Wire.endTransmission() == 0;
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
  if ((long)(millis() - nextAt) < 0) return;
  nextAt += REPORT_MS;

  int potRaw = readAverage(POT_PIN);
  int ldrRaw = readAverage(LDR_PIN);
  // TODO 3: แปลงหน่วยให้ถูก
  //   volts: 0 ถึง ADC_MAX เป็น 0 ถึง 3.3
  //   duty: เป็น 0 ถึง 255 ด้วย map
  //   fanPercent: เป็น 0 ถึง 100
  //   lightPercent: กลับทิศ เป็น 100 ถึง 0
  float volts = 0;
  int duty = 0;
  int fanPercent = 0;
  int lightPercent = 0;

  // TODO 4: ส่ง duty ออกที่ ENA_PIN ด้วย ledcWrite
  // TODO 5: เขียนจอด้วย lcdPercent ที่คอลัมน์ 6
  //   แถว 0 = lightPercent, แถว 1 = fanPercent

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
