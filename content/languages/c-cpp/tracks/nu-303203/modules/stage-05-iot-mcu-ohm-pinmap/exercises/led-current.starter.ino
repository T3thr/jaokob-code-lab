/*
 * คิดกระแสของ LED สองสี
 * สูตรข้างล่างลืมไปว่า LED ก็กินแรงดันเหมือนกัน ตัวเลขเลยสูงเกินจริง
 */
float ledCurrentMa(float vf, float ohms) {
  // TODO: แรงดันที่ตัวต้านทานได้รับจริงเหลือเท่าไร
  return 3.3 / ohms * 1000.0;
}

void show(const char *color, float vf, float ohms) {
  Serial.print(color);
  Serial.print(" ");
  Serial.print(ledCurrentMa(vf, ohms));
  Serial.println(" mA");
}

void setup() {
  Serial.begin(115200);
  show("red 220 ohm", 2.0, 220);
  show("red 330 ohm", 2.0, 330);
  show("blue 220 ohm", 3.0, 220);
}

void loop() {}
