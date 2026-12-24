/*
 * การทดลองที่ 5-2 ตามสมุดหน้า 50 และ 51
 * ลอกมาทุกตัวอักษรแล้วคอมไพล์ไม่ผ่าน อ่านข้อความจากตัวแปลภาษาว่าติดที่ตัวไหน
 */
#define ON LOW
#define OFF HIGH
int Relay1 = D3;
int Relay2 = D4;
int Relay3 = D5;
int Relay4 = D6;

void setup()
{
  Serial.begin(9600);
  pinMode(Relay1, OUTPUT);
  pinMode(Relay2, OUTPUT);
  pinMode(Relay3, OUTPUT);
  pinMode(Relay4, OUTPUT);
}

void loop()
{
  digitalWrite(Relay1, ON);
  Serial.println(“Relay1 = ON”);
  delay(1000);
  digitalWrite(Relay1, OFF);
  Serial.println(“Relay1 = OFF”);
  delay(1000);

  digitalWrite(Relay2, ON);
  Serial.println(“Relay2 = ON”);
  delay(1000);
  digitalWrite(Relay2, OFF);
  Serial.println(“Relay2 = OFF”);
  delay(1000);

  digitalWrite(Relay3, ON);
  Serial.println(“Relay3 = ON”);
  delay(1000);
  digitalWrite(Relay3, OFF);
  Serial.println(“Relay3 = OFF”);
  delay(1000);

  digitalWrite(Relay4, ON);
  Serial.println(“Relay4 = ON”);
  delay(1000);
  digitalWrite(Relay4, OFF);
  Serial.println(“Relay4 = OFF”);
  delay(1000);
}
