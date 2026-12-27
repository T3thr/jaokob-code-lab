// The Knowledge Codex: what a learner collects by running their own lesson code. An entry is unlocked by
// the symbols analyzeCpp() finds in the syntax tree, never by text search.
import { analyzeCpp, type CompatMode, type RunRequest, type SymbolCategory } from "@cp/code-runner";
import type { CodexUnlock, Sandbox } from "./db";

export const CODEX_CATEGORIES: readonly { id: SymbolCategory; label: string }[] = [
  { id: "keywords", label: "คีย์เวิร์ด" },
  { id: "operators", label: "ตัวดำเนินการ" },
  { id: "preprocessor", label: "พรีโพรเซสเซอร์" },
  { id: "stdlib", label: "ฟังก์ชันมาตรฐาน C" },
  { id: "hardware", label: "คำสั่ง ESP32 / NodeMCU" },
];

export interface CodexItem {
  /** The canonical symbol id of analyzeCpp(), which is also the Dexie key. */
  id: string;
  /** Sibling symbols this entry explains too, e.g. `--` beside `++`. */
  also?: readonly string[];
  category: SymbolCategory;
  title: string;
  /** What it is in a few words, in sight before it is unlocked. */
  meaningTh: string;
  explainTh: string;
  syntax: string;
  /** A whole program for the Sandbox that uses the entry and runs without an error. */
  starter: Pick<Sandbox, "mode" | "compatMode" | "code" | "stdin">;
}

type Starter = CodexItem["starter"];
type Row = [name: string, title: string, meaningTh: string, explainTh: string, syntax: string, starter: Starter, also?: string[]];

const indent = (code: string) => code.replace(/^(?=.)/gm, "  ");
/** A C program around `body`; `before` stands above main(). */
const c = (body: string, { before = "", stdin = "", headers = ["stdio.h"] } = {}): Starter => ({
  mode: "standard-c",
  code: `${headers.map((h) => `#include <${h}>\n`).join("")}\n${before && `${before}\n\n`}int main(void) {\n${indent(body)}\n  return 0;\n}\n`,
  stdin,
});
const sketch = (setup: string, loop: string, before = "", compatMode?: CompatMode): Starter => ({
  mode: "arduino-esp32",
  code: `${before && `${before}\n\n`}void setup() {\n${indent(setup)}\n}\n\nvoid loop() {\n${loop && `${indent(loop)}\n`}}\n`,
  stdin: "",
  ...(compatMode && { compatMode }),
});

const KEYWORDS: Row[] = [
  ["int", "int", "จำนวนเต็ม", "เก็บจำนวนเต็มทั้งบวกและลบ บน ESP32 และคอมพิวเตอร์ทั่วไปกินที่ 4 ไบต์ เก็บได้ราว ±2,147 ล้าน", "int ชื่อ = ค่า;", c('int age = 19;\nprintf("age = %d\\n", age);')],
  ["float", "float", "ทศนิยม 4 ไบต์", "เก็บทศนิยมแบบ IEEE-754 แม่นราว 6 ถึง 7 หลัก ใส่ f ท้ายตัวเลขเพื่อบอกว่าเป็น float ไม่ใช่ double", "float ชื่อ = 3.3f;", c('float volts = 3.3f;\nprintf("%.2f V\\n", volts);')],
  ["double", "double", "ทศนิยม 8 ไบต์", "ละเอียดกว่า float แม่นราว 15 หลัก ตัวเลขทศนิยมที่ไม่มี f ต่อท้ายเป็น double อยู่แล้ว", "double ชื่อ = 3.14159;", c('double pi = 3.14159265;\nprintf("%.8f\\n", pi);')],
  ["char", "char", "ตัวอักษร 1 ไบต์", "เก็บรหัส ASCII หนึ่งตัว จึงพิมพ์ออกมาเป็นตัวอักษรด้วย %c หรือเป็นตัวเลขด้วย %d ก็ได้", "char ชื่อ = 'A';", c('char grade = \'A\';\nprintf("%c = %d\\n", grade, grade);')],
  ["bool", "bool", "จริงหรือเท็จ", "เก็บได้แค่ true (1) กับ false (0) ภาษา C รุ่น C11 ต้องใส่ stdbool.h ก่อน ส่วนสเก็ตช์ ESP32 ใช้ได้เลย", "bool ชื่อ = true;", c('bool passed = 55 >= 50;\nprintf("passed = %d\\n", passed);', { headers: ["stdio.h", "stdbool.h"] })],
  ["void", "void", "ไม่มีค่า", "วางหน้าชื่อฟังก์ชันแปลว่าไม่คืนค่า วางในวงเล็บแปลว่าไม่รับอาร์กิวเมนต์", "void ชื่อ(void) { }", c("greet();", { before: 'void greet(void) {\n  printf("Hello\\n");\n}' })],
  ["unsigned", "unsigned", "ไม่มีค่าติดลบ", "ใช้ทุกบิตเก็บค่าบวก เพดานจึงสูงขึ้นเท่าตัว แต่ถ้าลบจนต่ำกว่า 0 ค่าจะวนไปเป็นเลขที่ใหญ่มาก", "unsigned int ชื่อ = 0;", c('unsigned int n = 0;\nn = n - 1;\nprintf("%u\\n", n);')],
  ["long", "long", "จำนวนเต็มแบบยาว", "บน ESP32 กว้าง 4 ไบต์เท่ากับ int ส่วน Linux 64 บิตกว้าง 8 ไบต์ เวลาจาก millis() เก็บด้วย unsigned long", "unsigned long ชื่อ = 0;", c('long seconds = 86400L;\nprintf("%ld\\n", seconds);')],
  ["const", "const", "ห้ามแก้ค่า", "บอกตัวแปลภาษาว่าค่านี้ไม่เปลี่ยน ถ้าเผลอเขียนทับจะคอมไพล์ไม่ผ่าน จึงเหมาะกับหมายเลขขาและค่าคงที่", "const int LED_PIN = 23;", c('const int LIMIT = 3;\nprintf("limit = %d\\n", LIMIT);')],
  ["static", "static", "จำค่าข้ามการเรียก", "ตัวแปร static ในฟังก์ชันมีกล่องเดียวตลอดโปรแกรม ฟังก์ชันจบแล้วค่าก็ยังอยู่ รอบหน้าจึงนับต่อได้", "static int count = 0;", c('for (int i = 0; i < 3; i++) printf("%d\\n", next());', { before: "int next(void) {\n  static int count = 0;\n  count++;\n  return count;\n}" })],
  ["volatile", "volatile", "ค่าอาจเปลี่ยนได้ทุกเมื่อ", "สั่งให้อ่านค่าจากหน่วยความจำใหม่ทุกครั้ง จำเป็นกับตัวแปรที่ ISR เขียนแล้ว loop() อ่าน", "volatile bool pressed = false;", sketch("Serial.begin(115200);\npinMode(4, INPUT_PULLUP);\nattachInterrupt(digitalPinToInterrupt(4), onPress, FALLING);", 'if (pressed) {\n  pressed = false;\n  Serial.println("pressed");\n}', "volatile bool pressed = false;\n\nvoid IRAM_ATTR onPress() {\n  pressed = true;\n}")],
  ["struct", "struct", "มัดข้อมูลหลายช่อง", "รวมตัวแปรต่างชนิดที่เป็นเรื่องเดียวกันไว้ในก้อนเดียว แล้วหยิบแต่ละช่องด้วยจุด", "struct Student {\n  int id;\n  float score;\n};", c('struct Student s = {101, 87.5f};\nprintf("%d %.1f\\n", s.id, s.score);', { before: "struct Student {\n  int id;\n  float score;\n};" })],
  ["enum", "enum", "ตั้งชื่อให้ชุดตัวเลข", "สร้างค่าคงที่เป็นชุด เริ่มที่ 0 แล้วเพิ่มทีละ 1 อ่านง่ายกว่าการจำว่าสถานะ 2 คืออะไร", "enum State { IDLE, RUN, STOP };", c('enum State now = RUN;\nprintf("state = %d\\n", now);', { before: "enum State { IDLE, RUN, STOP };" })],
  ["typedef", "typedef", "ตั้งชื่อใหม่ให้ชนิดข้อมูล", "ใช้ย่อชื่อชนิดที่ยาว เช่น struct ให้เหลือคำเดียว ไม่ได้สร้างชนิดใหม่ขึ้นมา", "typedef struct { int x; int y; } Point;", c('Point p = {3, 4};\nprintf("(%d, %d)\\n", p.x, p.y);', { before: "typedef struct {\n  int x;\n  int y;\n} Point;" })],
  ["sizeof", "sizeof", "ขนาดเป็นไบต์", "บอกว่าชนิดหรือตัวแปรกินที่กี่ไบต์ เอาขนาดทั้งอาร์เรย์หารด้วยขนาดช่องแรก ก็ได้จำนวนช่อง", "sizeof(a) / sizeof(a[0])", c('int a[5] = {0};\nprintf("%zu bytes, %zu items\\n", sizeof(a), sizeof(a) / sizeof(a[0]));')],
  ["if", "if", "ทำเมื่อเงื่อนไขจริง", "ถ้าค่าในวงเล็บไม่ใช่ 0 จะทำคำสั่งข้างใน ถ้าเป็น 0 ก็ข้ามไป", "if (เงื่อนไข) { }", c('int score = 72;\nif (score >= 50) {\n  printf("pass\\n");\n}')],
  ["else", "else", "ไม่อย่างนั้น", "ทางเลือกเมื่อ if ก่อนหน้าเป็นเท็จ ต่อเป็น else if เพื่อไล่ถามทีละเงื่อนไขได้", "if (a) { } else { }", c('int n = 7;\nif (n % 2 == 0) printf("even\\n");\nelse printf("odd\\n");')],
  ["switch", "switch", "เลือกทางจากค่าเดียว", "กระโดดไปยัง case ที่ตรงกับค่า เหมาะกับเมนูที่เทียบค่าเดิมซ้ำหลายครั้ง ค่าที่ใช้ต้องเป็นจำนวนเต็ม", "switch (menu) {\n  case 1: break;\n}", c('int menu = 2;\nswitch (menu) {\n  case 1: printf("deposit\\n"); break;\n  case 2: printf("withdraw\\n"); break;\n  default: printf("unknown\\n");\n}')],
  ["case", "case / default", "ป้ายปลายทางใน switch", "case บอกค่าที่ตรงกัน ส่วน default รับค่าที่ไม่ตรงกับใครเลย ถ้าลืม break โปรแกรมจะไหลไปทำ case ถัดไปด้วย", "case 1:\ndefault:", c('char grade = \'B\';\nswitch (grade) {\n  case \'A\':\n  case \'B\': printf("good\\n"); break;\n  default: printf("keep going\\n");\n}'), ["default"]],
  ["for", "for", "วนตามจำนวนรอบ", "รวมจุดเริ่ม เงื่อนไข และการขยับตัวนับไว้บรรทัดเดียว ใช้เมื่อรู้ว่าจะวนกี่รอบ", "for (int i = 0; i < n; i++) { }", c('for (int i = 1; i <= 5; i++) {\n  printf("%d\\n", i);\n}')],
  ["while", "while", "วนตราบที่ยังจริง", "ตรวจเงื่อนไขก่อนทุกรอบ ถ้าเป็นเท็จตั้งแต่แรกก็ไม่ได้ทำเลยสักรอบ", "while (เงื่อนไข) { }", c('int n = 100;\nwhile (n > 0) {\n  printf("%d\\n", n);\n  n = n / 2;\n}')],
  ["do", "do ... while", "ทำก่อนแล้วค่อยถาม", "ทำข้างในอย่างน้อย 1 รอบ แล้วจึงตรวจเงื่อนไขที่ท้ายลูป อย่าลืมเครื่องหมาย ; หลังวงเล็บ", "do { } while (เงื่อนไข);", c('int tries = 0;\ndo {\n  tries++;\n  printf("try %d\\n", tries);\n} while (tries < 3);')],
  ["break", "break", "ออกจากลูปหรือ switch", "หยุดลูปหรือ switch ชั้นในสุดทันที แล้วไปทำคำสั่งที่อยู่ถัดออกไป", "break;", c('for (int i = 0; i < 100; i++) {\n  if (i * i > 50) {\n    printf("first i = %d\\n", i);\n    break;\n  }\n}')],
  ["continue", "continue", "ข้ามไปรอบถัดไป", "ทิ้งคำสั่งที่เหลือของรอบนี้ ถ้าอยู่ใน for ตัวนับก็ยังขยับตามปกติ", "continue;", c('for (int i = 1; i <= 6; i++) {\n  if (i % 3 == 0) continue;\n  printf("%d\\n", i);\n}')],
  ["return", "return", "จบฟังก์ชันพร้อมส่งค่า", "ส่งค่ากลับไปยังจุดที่เรียกแล้วออกจากฟังก์ชันทันที คำสั่งที่อยู่หลังจากนั้นจะไม่ทำงาน", "return ค่า;", c('printf("%d\\n", square(9));', { before: "int square(int n) {\n  return n * n;\n}" })],
];

const OPERATORS: Row[] = [
  ["=", "=", "ใส่ค่า", "คำนวณฝั่งขวาให้เสร็จก่อน แล้วเก็บลงตัวแปรฝั่งซ้าย อย่าสับสนกับ == ที่ใช้เทียบค่า", "x = 5;", c('int x;\nx = 5;\nx = x + 1;\nprintf("%d\\n", x);')],
  ["+", "+", "บวก", "ถ้าข้างใดข้างหนึ่งเป็นทศนิยม ผลก็เป็นทศนิยมด้วย", "a + b", c('int a = 7;\nint b = 5;\nprintf("%d\\n", a + b);')],
  ["-", "-", "ลบ", "ลบค่าขวาออกจากค่าซ้าย ถ้าลบเวลาแบบ unsigned long ผลก็ยังถูก แม้ millis() จะวนกลับไปเริ่มที่ 0", "a - b", c('int balance = 500;\nint paid = 120;\nprintf("%d\\n", balance - paid);')],
  ["*", "*", "คูณ", "ทำก่อนบวกกับลบเสมอ ถ้าอยากให้บวกก่อนต้องใส่วงเล็บ", "a * b", c('int price = 45;\nint count = 3;\nprintf("%d\\n", price * count);')],
  ["/", "/", "หาร", "จำนวนเต็มหารกันจะตัดเศษทิ้ง 7 / 2 จึงได้ 3 ถ้าอยากได้ 3.5 ต้องมีข้างหนึ่งเป็นทศนิยม", "a / b", c('int a = 7;\nprintf("%d\\n", a / 2);\nprintf("%.1f\\n", a / 2.0);')],
  ["%", "%", "เศษจากการหาร", "ใช้เช็กเลขคู่คี่ หรือวนตัวเลขให้อยู่ในช่วงที่กำหนด ใช้ได้กับจำนวนเต็มเท่านั้น", "a % b", c('int minutes = 135;\nprintf("%d:%d\\n", minutes / 60, minutes % 60);')],
  ["==", "==", "เท่ากันไหม", "ได้ 1 เมื่อเท่ากัน ได้ 0 เมื่อไม่เท่ากัน ถ้าเขียน = ตัวเดียวในเงื่อนไขจะกลายเป็นการใส่ค่า", "a == b", c('int pin = 1234;\nprintf("%d\\n", pin == 1234);')],
  ["!=", "!=", "ต่างกันไหม", "ได้ 1 เมื่อสองข้างไม่เท่ากัน ใช้บ่อยตอนเช็กว่า scanf อ่านครบหรือไม่", "a != b", c('int code = 7;\nif (code != 0) printf("error %d\\n", code);')],
  ["<", "<  >", "น้อยกว่า มากกว่า", "ได้ 1 หรือ 0 เหมือนการเทียบแบบอื่น จะเช็กช่วงต้องแยกเป็นสองเงื่อนไข เพราะ 0 < x < 10 ไม่ได้แปลตามคณิตศาสตร์", "a < b", c('int x = 42;\nprintf("%d\\n", x > 0 && x < 10);'), [">"]],
  ["<=", "<=  >=", "รวมค่าเท่ากันด้วย", "ต่างจาก < และ > ตรงขอบ คะแนน 50 ผ่านเมื่อเขียน score >= 50 แต่ไม่ผ่านถ้าเขียน score > 50", "a <= b", c('int score = 50;\nprintf("%d %d\\n", score >= 50, score <= 49);'), [">="]],
  ["&&", "&&", "และ", "จริงเมื่อจริงทั้งสองข้าง ถ้าข้างซ้ายเป็นเท็จก็จะไม่คำนวณข้างขวาเลย", "a && b", c('int age = 20;\nint hasTicket = 1;\nif (age >= 18 && hasTicket) printf("enter\\n");')],
  ["||", "||", "หรือ", "จริงเมื่อมีข้างใดข้างหนึ่งจริง ถ้าข้างซ้ายจริงแล้วจะไม่คำนวณข้างขวา", "a || b", c('int day = 7;\nif (day == 6 || day == 7) printf("weekend\\n");')],
  ["!", "!", "กลับจริงเป็นเท็จ", "ค่าที่เป็น 0 กลายเป็น 1 ค่าอื่นทั้งหมดกลายเป็น 0", "!a", c('int ready = 0;\nif (!ready) printf("wait\\n");')],
  ["++", "++  --", "เพิ่มหรือลดทีละ 1", "i++ ใช้ค่าเดิมก่อนแล้วค่อยเพิ่ม ส่วน ++i เพิ่มก่อนแล้วค่อยใช้", "i++;\n--i;", c('int i = 5;\nprintf("%d\\n", i++);\nprintf("%d\\n", i);\ni--;\nprintf("%d\\n", i);'), ["--"]],
  ["+=", "+=  -=  *=  /=", "คำนวณแล้วเก็บที่เดิม", "x += 3 สั้นกว่า x = x + 3 แต่ได้ผลเหมือนกัน เครื่องหมายคำนวณตัวอื่นก็ย่อแบบนี้ได้", "x += 3;", c('int total = 0;\nfor (int i = 1; i <= 4; i++) total += i;\nprintf("%d\\n", total);'), ["-=", "*=", "/=", "%="]],
  ["?:", "? :", "เลือกค่าจากเงื่อนไข", "ได้ค่าหน้า : เมื่อจริง และได้ค่าหลัง : เมื่อเท็จ เหมาะกับการเลือกค่าสั้น ๆ ในบรรทัดเดียว", "เงื่อนไข ? a : b", c('int n = 8;\nprintf("%s\\n", n % 2 == 0 ? "even" : "odd");')],
  ["&", "&", "และทีละบิต", "บิตผลลัพธ์เป็น 1 เมื่อเป็น 1 ทั้งคู่ ใช้ดูว่าบิตที่สนใจเปิดอยู่หรือไม่", "flags & MASK", c('int flags = 6;\nprintf("%d\\n", (flags & 2) != 0);'), ["&="]],
  ["|", "|", "หรือทีละบิต", "ใช้เปิดบิตที่ต้องการโดยไม่กระทบบิตอื่น", "flags | MASK", c('int flags = 1;\nflags = flags | 4;\nprintf("%d\\n", flags);'), ["|="]],
  ["^", "^", "สลับบิต", "บิตที่ต่างกันได้ 1 บิตที่เหมือนกันได้ 0 ทำซ้ำสองครั้งก็กลับมาเป็นค่าเดิม", "flags ^ MASK", c('int led = 1;\nled = led ^ 1;\nprintf("%d\\n", led);\nled = led ^ 1;\nprintf("%d\\n", led);'), ["^="]],
  ["~", "~", "กลับทุกบิต", "0 เป็น 1 และ 1 เป็น 0 ใช้คู่กับ & เพื่อปิดบิตเดียวโดยไม่แตะบิตที่เหลือ", "flags & ~MASK", c('int flags = 7;\nflags = flags & ~2;\nprintf("%d\\n", flags);')],
  ["<<", "<<", "เลื่อนบิตไปทางซ้าย", "เลื่อน 1 ตำแหน่งเท่ากับคูณ 2 ส่วน 1 << n ได้เลขที่มีบิต n เปิดอยู่บิตเดียว", "1 << n", c('for (int n = 0; n < 4; n++) printf("%d\\n", 1 << n);'), ["<<="]],
  [">>", ">>", "เลื่อนบิตไปทางขวา", "กับค่าที่ไม่ติดลบ เลื่อน 1 ตำแหน่งเท่ากับหาร 2 แล้วทิ้งเศษ ใช้คู่กับ & 1 เพื่ออ่านทีละบิต", "(x >> n) & 1", c('int x = 5;\nfor (int n = 3; n >= 0; n--) printf("%d", (x >> n) & 1);\nprintf("\\n");'), [">>="]],
  ["&x", "&x", "ที่อยู่ของตัวแปร", "scanf ต้องรู้ที่อยู่ของกล่องจึงจะเขียนค่าลงไปได้ เลยต้องใส่ & หน้าชื่อตัวแปร", "&x", c("int x = 1;\nchange(&x);\nprintf(\"%d\\n\", x);", { before: "void change(int *p) {\n  *p = 99;\n}" })],
  ["*p", "*p", "ค่าที่ตัวชี้ชี้อยู่", "ตามตัวชี้ไปยังกล่องปลายทาง แล้วอ่านหรือเขียนค่าในกล่องนั้น", "*p = 10;", c('int x = 1;\nint *p = &x;\n*p = 10;\nprintf("%d\\n", x);')],
  ["->", "->", "ช่องของ struct ผ่านตัวชี้", "p->id เท่ากับ (*p).id ใช้เมื่อมีตัวชี้ไปยัง struct ไม่ใช่ตัว struct เอง", "p->id", c('struct Item a = {7};\nstruct Item *p = &a;\nprintf("%d\\n", p->id);', { before: "struct Item {\n  int id;\n};" })],
  [".", ".", "ช่องของ struct", "หยิบข้อมูลช่องเดียวออกมาจาก struct ทั้งก้อน", "s.score", c('struct Point p = {3, 4};\np.x = 10;\nprintf("%d %d\\n", p.x, p.y);', { before: "struct Point {\n  int x;\n  int y;\n};" })],
  ["[]", "[ ]", "ช่องในอาร์เรย์", "ช่องแรกคือช่องที่ 0 อาร์เรย์ 5 ช่องจึงจบที่ช่อง 4 ถ้าอ่านเลยจากนั้นผลจะเชื่อไม่ได้", "a[0]", c('int a[3] = {10, 20, 30};\nfor (int i = 0; i < 3; i++) printf("%d\\n", a[i]);')],
  ["(type)", "(ชนิด)", "แปลงชนิดข้อมูล", "แปลงค่าเป็นชนิดในวงเล็บเฉพาะตรงนั้น (int)3.9 ได้ 3 เพราะตัดเศษทิ้ง ไม่ได้ปัดขึ้น", "(float)sum / n", c('int sum = 7;\nprintf("%.2f\\n", (float)sum / 2);\nprintf("%d\\n", (int)3.9);')],
];

const PREPROCESSOR: Row[] = [
  ["#include", "#include", "ดึงไฟล์หัวเข้ามา", "คัดลอกคำประกาศจากไฟล์หัวมาวางตรงนี้ก่อนคอมไพล์ ตัวแปลภาษาจึงรู้จักฟังก์ชันที่จะเรียก", "#include <stdio.h>", c('printf("Hello\\n");')],
  ["#define", "#define", "ตั้งชื่อแทนข้อความ", "แทนชื่อด้วยข้อความที่กำหนดก่อนคอมไพล์ จึงไม่ต้องมี = และไม่ต้องมี ; ต่อท้าย", "#define MAX 40", c('printf("%d\\n", MAX_SCORE);', { before: "#define MAX_SCORE 40" })],
  ["<stdio.h>", "<stdio.h>", "รับและแสดงข้อมูล", "ไฟล์หัวของ printf, scanf และ getchar เกือบทุกโปรแกรม C ต้องใช้", "#include <stdio.h>", c('printf("stdio ready\\n");')],
  ["<stdlib.h>", "<stdlib.h>", "งานทั่วไปและ Heap", "ไฟล์หัวของ malloc, free, exit และ abs", "#include <stdlib.h>", c('printf("%d\\n", abs(-12));', { headers: ["stdio.h", "stdlib.h"] })],
  ["<string.h>", "<string.h>", "งานกับสตริงและก้อนไบต์", "ไฟล์หัวของ strlen, strcpy, strcmp, memcpy และ memset", "#include <string.h>", c('printf("%zu\\n", strlen("ESP32"));', { headers: ["stdio.h", "string.h"] })],
  ["<math.h>", "<math.h>", "คณิตศาสตร์", "ไฟล์หัวของ sqrt, pow และ fabs ถ้าคอมไพล์ด้วย gcc บน Linux ต้องเติม -lm ด้วย", "#include <math.h>", c('printf("%.3f\\n", sqrt(2.0));', { headers: ["stdio.h", "math.h"] })],
  ["<stdbool.h>", "<stdbool.h>", "ชนิด bool", "ทำให้ C11 รู้จัก bool, true และ false ตั้งแต่ C23 เป็นต้นไปใช้ได้โดยไม่ต้องใส่", "#include <stdbool.h>", c('bool on = true;\nprintf("%d\\n", on);', { headers: ["stdio.h", "stdbool.h"] })],
  ["NULL", "NULL", "ตัวชี้ที่ไม่ได้ชี้ไปไหน", "malloc คืน NULL เมื่อจองที่ไม่ได้ จึงต้องเช็กก่อนใช้ ถ้าตาม NULL ไป โปรแกรมจะพัง", "if (p == NULL) { }", c('int *p = NULL;\nif (p == NULL) printf("no target yet\\n");')],
];

const STDLIB: Row[] = [
  ["printf", "printf()", "พิมพ์ตามรูปแบบ", "แทน %d, %.2f, %c และ %s ด้วยค่าที่ส่งตามมาทีละตัว ชนิดของค่าต้องตรงกับรหัสรูปแบบ", 'printf("%d\\n", x);', c('int id = 101;\nfloat score = 87.5f;\nprintf("%d: %.1f\\n", id, score);')],
  ["scanf", "scanf()", "อ่านค่าจากผู้ใช้", "คืนจำนวนช่องที่อ่านสำเร็จ ก่อนใช้ค่าให้เช็กทุกครั้งว่าได้ครบ", 'scanf("%d", &x)', c('int x = 0;\nif (scanf("%d", &x) != 1) {\n  printf("not a number\\n");\n  return 1;\n}\nprintf("double = %d\\n", x * 2);', { stdin: "21\n" })],
  ["getchar", "getchar()", "อ่านทีละตัวอักษร", "คืนรหัสของตัวถัดไปใน stdin รวมถึง \\n ที่ค้างอยู่ และคืน EOF เมื่ออ่านจนหมด", "int ch = getchar();", c('int ch = getchar();\nprintf("%c = %d\\n", ch, ch);', { stdin: "K\n" })],
  ["exit", "exit()", "จบโปรแกรมทันที", "หยุดทั้งโปรแกรมจากฟังก์ชันไหนก็ได้ ค่า 0 แปลว่าเรียบร้อย ค่าอื่นแปลว่ามีปัญหา", "exit(1);", c('stop("done");', { headers: ["stdio.h", "stdlib.h"], before: 'void stop(const char *why) {\n  printf("%s\\n", why);\n  exit(0);\n}' })],
  ["abs", "abs()", "ค่าสัมบูรณ์", "ตัดเครื่องหมายลบออกจากจำนวนเต็ม ถ้าเป็นทศนิยมให้ใช้ fabs() แทน", "abs(a - b)", c('int a = 3;\nint b = 10;\nprintf("%d\\n", abs(a - b));', { headers: ["stdio.h", "stdlib.h"] })],
  ["malloc", "malloc()", "จองที่บน Heap", "จองตามจำนวนไบต์ที่ขอแล้วคืนตัวชี้มา ข้างในยังไม่มีค่าเริ่มต้น ถ้าอยากได้ 0 ทุกช่องให้ใช้ calloc()", "int *a = malloc(n * sizeof *a);", c('int *a = malloc(3 * sizeof *a);\nif (a == NULL) return 1;\nfor (int i = 0; i < 3; i++) a[i] = i * i;\nprintf("%d\\n", a[2]);\nfree(a);', { headers: ["stdio.h", "stdlib.h"] }), ["calloc"]],
  ["free", "free()", "คืนที่บน Heap", "จองด้วย malloc กี่ครั้งต้องคืนเท่านั้นครั้ง คืนแล้วห้ามใช้ตัวชี้เดิมอีก", "free(p);\np = NULL;", c('int *p = malloc(sizeof *p);\nif (p == NULL) return 1;\n*p = 5;\nprintf("%d\\n", *p);\nfree(p);\np = NULL;', { headers: ["stdio.h", "stdlib.h"] })],
  ["strlen", "strlen()", "ความยาวสตริง", "นับไบต์จนเจอ '\\0' โดยไม่นับ '\\0' เอง กล่องที่ใช้เก็บจึงต้องกว้างกว่านี้อีก 1 ช่อง ส่วนอักษรไทยกินตัวละ 3 ไบต์", "strlen(name)", c('char name[16] = "Malee";\nprintf("%zu of %zu\\n", strlen(name), sizeof(name));', { headers: ["stdio.h", "string.h"] })],
  ["strcpy", "strcpy()", "คัดลอกสตริง", "คัดลอกจนถึง '\\0' โดยไม่เช็กว่าปลายทางกว้างพอไหม ใช้เฉพาะตอนที่แน่ใจเรื่องขนาดแล้ว", "strcpy(dest, src);", c('char copy[16];\nstrcpy(copy, "JaoKob");\nprintf("%s\\n", copy);', { headers: ["stdio.h", "string.h"] })],
  ["strncpy", "strncpy()", "คัดลอกแบบจำกัดจำนวน", "ไม่เขียนเกินจำนวนที่กำหนด แต่ถ้าต้นทางยาวกว่าจะไม่มี '\\0' ปิดท้าย ต้องเติมเอง", "strncpy(dest, src, sizeof dest - 1);", c('char tag[5] = "";\nstrncpy(tag, "SENSOR", sizeof(tag) - 1);\ntag[4] = \'\\0\';\nprintf("%s\\n", tag);', { headers: ["stdio.h", "string.h"] })],
  ["strcmp", "strcmp()", "เทียบสตริง", "คืน 0 เมื่อเหมือนกันทุกตัว ใช้ == เทียบสตริงไม่ได้ เพราะแบบนั้นเทียบที่อยู่ ไม่ใช่ตัวอักษร", "strcmp(a, b) == 0", c('char cmd[8] = "ON";\nif (strcmp(cmd, "ON") == 0) printf("switch on\\n");', { headers: ["stdio.h", "string.h"] })],
  ["memcpy", "memcpy()", "คัดลอกก้อนไบต์", "คัดลอกตามจำนวนไบต์ที่บอก ใช้ได้กับทุกชนิดรวมถึง struct แต่สองก้อนต้องไม่ทับกัน", "memcpy(&dest, &src, sizeof dest);", c('int from[3] = {1, 2, 3};\nint to[3];\nmemcpy(to, from, sizeof(to));\nprintf("%d %d %d\\n", to[0], to[1], to[2]);', { headers: ["stdio.h", "string.h"] })],
  ["memset", "memset()", "เติมไบต์เดียวกันทั้งก้อน", "มักใช้ล้างให้เป็น 0 ทั้งก้อน ค่าที่ใส่มีผลทีละไบต์ จึงเติมเลข 1 ให้ int ทุกช่องด้วยวิธีนี้ไม่ได้", "memset(a, 0, sizeof a);", c('int a[3] = {7, 8, 9};\nmemset(a, 0, sizeof(a));\nprintf("%d %d %d\\n", a[0], a[1], a[2]);', { headers: ["stdio.h", "string.h"] })],
  ["pow", "pow()", "ยกกำลัง", "รับและคืนค่าเป็น double ภาษา C ไม่มีเครื่องหมายยกกำลัง ส่วน ^ เป็นการสลับบิต", "pow(2, 10)", c('printf("%.0f\\n", pow(2, 10));', { headers: ["stdio.h", "math.h"] })],
  ["sqrt", "sqrt()", "รากที่สอง", "คืนค่าเป็น double ถ้าใส่ค่าติดลบจะได้ NaN ซึ่งไม่เท่ากับเลขใดเลย", "sqrt(x)", c('double a = 3;\ndouble b = 4;\nprintf("%.1f\\n", sqrt(a * a + b * b));', { headers: ["stdio.h", "math.h"] })],
];

const LED = "const int LED_PIN = 23;";
const LCD = "#include <Wire.h>\n#include <LiquidCrystal_I2C.h>\n\nLiquidCrystal_I2C lcd(0x27, 16, 2);";
const HARDWARE: Row[] = [
  ["setup()", "setup()", "ทำครั้งเดียวตอนเริ่ม", "บอร์ดเรียกให้เองหนึ่งครั้งหลังเปิดเครื่องหรือกดรีเซ็ต ใช้ตั้งโหมดขาและเปิด Serial", "void setup() { }", sketch('Serial.begin(115200);\nSerial.println("ready");', "")],
  ["loop()", "loop()", "ทำซ้ำไม่รู้จบ", "บอร์ดเรียกซ้ำทันทีที่จบรอบ จึงไม่ต้องเขียน while (1) ครอบอีกชั้น", "void loop() { }", sketch("Serial.begin(115200);", "rounds++;\nSerial.println(rounds);\ndelay(500);", "int rounds = 0;")],
  ["pinMode", "pinMode()", "ตั้งหน้าที่ให้ขา", "บอกว่าขานี้ใช้จ่ายไฟออกหรือรับสัญญาณเข้า เรียกใน setup() ก่อนใช้ขานั้น", "pinMode(23, OUTPUT);", sketch("pinMode(LED_PIN, OUTPUT);\ndigitalWrite(LED_PIN, HIGH);", "", LED)],
  ["digitalWrite", "digitalWrite()", "สั่งขาให้ HIGH หรือ LOW", "HIGH จ่ายราว 3.3 V ส่วน LOW ดึงลง 0 V ถ้าต่อ LED ต้องมีตัวต้านทานจำกัดกระแสเสมอ", "digitalWrite(23, HIGH);", sketch("pinMode(LED_PIN, OUTPUT);", "digitalWrite(LED_PIN, HIGH);\ndelay(500);\ndigitalWrite(LED_PIN, LOW);\ndelay(500);", LED)],
  ["digitalRead", "digitalRead()", "อ่านขาว่า HIGH หรือ LOW", "ปุ่มที่ต่อลง GND และใช้ INPUT_PULLUP ตอนกดจะอ่านได้ LOW ตรงข้ามกับที่หลายคนคาด", "digitalRead(4)", sketch("Serial.begin(115200);\npinMode(4, INPUT_PULLUP);", 'if (digitalRead(4) == LOW) Serial.println("pressed");\nelse Serial.println("released");\ndelay(200);')],
  ["analogRead", "analogRead()", "อ่านแรงดันเป็นตัวเลข", "ADC ของ ESP32 ละเอียด 12 บิต จึงได้ค่า 0 ถึง 4095 ถ้าใช้ขา 32 ถึง 39 (ADC1) เปิด Wi-Fi แล้วก็ยังอ่านได้", "analogRead(34)", sketch("Serial.begin(115200);", "int raw = analogRead(34);\nSerial.println(raw * 3.3 / 4095);\ndelay(500);")],
  ["analogWrite", "analogWrite()", "PWM แบบสมุดแล็บ NU 303203", "บน NodeMCU ในสมุดแล็บรับค่า 0 ถึง 1023 ถ้าเขียนให้ ESP32 ให้ใช้ ledcAttach() กับ ledcWrite() แทน", "analogWrite(D5, 512);", sketch("pinMode(D5, OUTPUT);", "analogWrite(D5, 512);\ndelay(500);\nanalogWrite(D5, 0);\ndelay(500);", "", "nu-303203")],
  ["delay", "delay()", "หยุดรอเป็นมิลลิวินาที", "ระหว่างรอ loop() ไม่ได้ทำอะไรเลย ปุ่มที่กดตอนนั้นจึงอาจพลาดไป ถ้าต้องทำหลายอย่างพร้อมกันให้ดูเวลาด้วย millis()", "delay(500);", sketch("Serial.begin(115200);", 'Serial.println("tick");\ndelay(1000);')],
  ["millis", "millis()", "เวลาตั้งแต่เปิดเครื่อง", "คืนมิลลิวินาทีเป็น unsigned long ลบกับเวลาที่จำไว้ก็รู้ว่าผ่านไปนานเท่าไร โดยไม่ต้องหยุดรอ", "millis() - lastMs >= 500", sketch("Serial.begin(115200);", 'if (millis() - lastMs >= 500) {\n  lastMs = millis();\n  Serial.println("half a second");\n}\ndelay(100);', "unsigned long lastMs = 0;")],
  ["Serial.begin", "Serial.begin()", "เปิดพอร์ต Serial", "ตั้งความเร็วสื่อสารกับคอมพิวเตอร์ Serial Monitor ต้องเลือกความเร็วเดียวกัน ไม่อย่างนั้นจะเห็นเป็นตัวอักษรเพี้ยน", "Serial.begin(115200);", sketch('Serial.begin(115200);\nSerial.println("Serial ready");', "")],
  ["Serial.print", "Serial.print()  println()", "ส่งข้อความขึ้นจอคอม", "print พิมพ์ต่อกันในบรรทัดเดิม ส่วน println ขึ้นบรรทัดใหม่ให้ด้วย ใช้ดูค่าตัวแปรระหว่างทำงาน", 'Serial.println("on");', sketch("Serial.begin(115200);", 'Serial.print("t = ");\nSerial.println(millis());\ndelay(500);'), ["Serial.println"]],
  ["Serial.available", "Serial.available()", "มีข้อมูลรออ่านกี่ไบต์", "คืนจำนวนไบต์ที่ส่งมาถึงแล้วแต่ยังไม่ได้อ่าน เช็กก่อนเรียก Serial.read() ทุกครั้ง", "if (Serial.available() > 0) { }", sketch("Serial.begin(115200);", "Serial.println(Serial.available());\ndelay(500);")],
  ["Serial.read", "Serial.read()", "อ่านมาหนึ่งไบต์", "หยิบไบต์แรกออกจากคิว ถ้าไม่มีข้อมูลจะได้ -1 จึงควรเก็บผลด้วย int", "int c = Serial.read();", sketch("Serial.begin(115200);", 'int c = Serial.read();\nif (c < 0) Serial.println("nothing yet");\nelse Serial.println(c);\ndelay(500);')],
  ["HIGH", "HIGH / LOW", "ระดับไฟของขาดิจิทัล", "HIGH คือ 1 หรือราว 3.3 V ส่วน LOW คือ 0 หรือ 0 V ขาของ ESP32 รับ 5 V ตรง ๆ ไม่ได้", "digitalWrite(23, HIGH);", sketch("Serial.begin(115200);\nSerial.println(HIGH);\nSerial.println(LOW);", ""), ["LOW"]],
  ["INPUT_PULLUP", "INPUT_PULLUP", "ขารับที่ดึงขึ้นไว้ให้", "เปิดตัวต้านทานในชิปให้ขาเป็น HIGH ตอนไม่มีใครกด ต่อปุ่มลง GND ได้เลย แต่ขา 34 ถึง 39 ไม่มีตัวต้านทานนี้", "pinMode(4, INPUT_PULLUP);", sketch("Serial.begin(115200);\npinMode(4, INPUT_PULLUP);\nSerial.println(digitalRead(4));", "")],
  ["ledcAttach", "ledcAttach()", "เปิด PWM ให้ขา", "ตั้งความถี่และจำนวนบิตของ duty ใน Arduino-ESP32 core 3.x เรียกครั้งเดียวใน setup() ก็พอ", "ledcAttach(18, 5000, 8);", sketch("ledcAttach(18, 5000, 8);\nledcWrite(18, 128);", "")],
  ["ledcWrite", "ledcWrite()", "ตั้งความกว้างพัลส์ PWM", "ที่ 8 บิต ค่า 0 คือดับ 255 คือเต็ม และ 128 คือเปิดราวครึ่งเวลา LED จึงดูหรี่ลง", "ledcWrite(18, 128);", sketch("ledcAttach(18, 5000, 8);", "ledcWrite(18, duty);\nduty = (duty + 64) % 256;\ndelay(300);", "int duty = 0;")],
  ["map", "map()", "แปลงช่วงตัวเลข", "ย่อหรือขยายค่าจากช่วงหนึ่งไปอีกช่วง คิดเป็นจำนวนเต็มจึงตัดเศษทิ้ง และไม่จำกัดผลให้อยู่ในช่วงปลายทาง", "map(raw, 0, 4095, 0, 255)", sketch("Serial.begin(115200);", "int raw = analogRead(34);\nSerial.println(map(raw, 0, 4095, 0, 100));\ndelay(500);")],
  ["attachInterrupt", "attachInterrupt()", "เรียกฟังก์ชันทันทีที่ขาเปลี่ยน", "ผูกขากับฟังก์ชันสั้น ๆ (ISR) ที่จะแทรกเข้ามาเมื่อสัญญาณเปลี่ยน ในนั้นควรแค่ตั้งธง แล้วไปทำงานจริงใน loop()", "attachInterrupt(digitalPinToInterrupt(4), onPress, FALLING);", sketch("Serial.begin(115200);\npinMode(4, INPUT_PULLUP);\nattachInterrupt(digitalPinToInterrupt(4), onPress, FALLING);", "Serial.println(presses);\ndelay(500);", "volatile int presses = 0;\n\nvoid IRAM_ATTR onPress() {\n  presses++;\n}")],
  ["LiquidCrystal_I2C", "LiquidCrystal_I2C", "จอ LCD ผ่านสาย I2C", "บอกที่อยู่ I2C จำนวนคอลัมน์ และจำนวนแถว โมดูลส่วนใหญ่ใช้ 0x27 บางรุ่นใช้ 0x3F", "LiquidCrystal_I2C lcd(0x27, 16, 2);", sketch('Wire.begin(21, 22);\nlcd.init();\nlcd.backlight();\nlcd.print("Hello");', "", LCD)],
  ["lcd.print", "lcd.print()", "เขียนลงจอ LCD", "เขียนต่อจากตำแหน่งเคอร์เซอร์ เลือกช่องก่อนด้วย lcd.setCursor(คอลัมน์, แถว) ซึ่งเริ่มนับจาก 0", 'lcd.setCursor(0, 1);\nlcd.print("OK");', sketch('Wire.begin(21, 22);\nlcd.init();\nlcd.backlight();\nlcd.setCursor(0, 1);\nlcd.print("JaoKob");', "", LCD), ["lcd.setCursor"]],
  ["D0-D8", "D0 ถึง D8", "ชื่อขาบน NodeMCU", "ชื่อที่พิมพ์บนบอร์ด NodeMCU V.3 ไม่ตรงกับหมายเลข GPIO เช่น D4 คือ GPIO 2 ส่วน ESP32 ใช้หมายเลข GPIO ตรง ๆ", "digitalWrite(D4, HIGH);", sketch("pinMode(D4, OUTPUT);", "digitalWrite(D4, HIGH);\ndelay(500);\ndigitalWrite(D4, LOW);\ndelay(500);", "", "nu-303203")],
];

const items = (category: SymbolCategory, rows: Row[]): CodexItem[] =>
  rows.map(([name, title, meaningTh, explainTh, syntax, starter, also]) => ({
    id: `${category}:${name}`,
    ...(also && { also: also.map((sibling) => `${category}:${sibling}`) }),
    category,
    title,
    meaningTh,
    explainTh,
    syntax,
    starter,
  }));

export const CODEX: readonly CodexItem[] = [
  ...items("keywords", KEYWORDS),
  ...items("operators", OPERATORS),
  ...items("preprocessor", PREPROCESSOR),
  ...items("stdlib", STDLIB),
  ...items("hardware", HARDWARE),
];

const BY_SYMBOL = new Map(CODEX.flatMap((item) => [item.id, ...(item.also ?? [])].map((id) => [id, item] as const)));
/** A one-line expression longer than this is no snippet to look back at. */
const MAX_SNIPPET = 160;

/** What one clean run of a lesson's code hands to recordCodexUnlocks(): the entries it used, each with its first line. */
export function codexUnlocks(
  code: string,
  mode: RunRequest["executionProfile"],
  compatMode: CompatMode,
  lessonKey: string,
  files?: Record<string, string>,
): CodexUnlock[] {
  const lines = code.split("\n");
  const unlocks = new Map<string, CodexUnlock>();
  for (const { id, line } of analyzeCpp(code, mode, compatMode, files)?.symbols ?? []) {
    const item = BY_SYMBOL.get(id);
    if (!item || unlocks.has(item.id)) continue;
    unlocks.set(item.id, {
      id: item.id,
      category: item.category,
      firstLessonKey: lessonKey,
      firstSnippet: (lines[line - 1] ?? "").trim().slice(0, MAX_SNIPPET),
    });
  }
  return [...unlocks.values()];
}

/** The titles of unlocked entries, in the order given; an id from an older catalog is left out. */
export const codexTitles = (ids: readonly string[]): string[] =>
  ids.flatMap((id) => BY_SYMBOL.get(id)?.title ?? []);

export type CodexStatus = "all" | "unlocked" | "locked";

/** The entries a filter leaves, by category, status and words found in the title, meaning or explanation. */
export function filterCodex(
  owned: ReadonlySet<string>,
  { category, status, query }: { category: SymbolCategory | "all"; status: CodexStatus; query: string },
): CodexItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return CODEX.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (status !== "all" && owned.has(item.id) !== (status === "unlocked")) return false;
    // A locked entry shows its title and meaning only, so only those can match.
    const text = [item.id, ...(item.also ?? []), item.title, item.meaningTh, owned.has(item.id) ? item.explainTh : ""]
      .join(" ")
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
