// NU 303203 lab-manual programs (FR-P2-RUN-002): accepted with educational warnings in Compat Mode,
// rejected with an actionable error in the default strict ISO C mode.
import { describe, expect, it } from "vitest";
import { NU_COMPAT } from "../core/nu-compat.ts";
import type { CompatMode, HardwareInputs, RunResult } from "../core/port.ts";
import { runCpp } from "./run.ts";

const run = (sourceCode: string, stdin = "", compatMode: CompatMode = "nu-303203") =>
  runCpp({ executionProfile: "standard-c", sourceCode, stdin, compatMode });
const codes = (r: RunResult) => r.diagnostics.map((d) => `${d.severity} ${d.code} ${d.line}`);
const errors = (r: RunResult) => r.diagnostics.filter((d) => d.severity === "error");
const NU_HEAD = ["warning nu-compat-quoted-header 1", "warning nu-compat-conio 2"];

const LAB01_5 = `#include "stdio.h"
#include "conio.h"

main ()
{
    float x1, x2, x3, x4, x5, x6, average;
    int number;
    x1 = x2 = x3 = x4 = x5 = x6 = 0;
    printf ("\\n Enter up to six numbers terminated with a \\x24");
    number = scanf ("%f%f%f%f%f%f", &x1, &x2, &x3, &x4, &x5, &x6);
    average = (x1 + x2 + x3 + x4 + x5 + x6)/number;
    printf ("\\n Average of %d numbers = %f ", number, average);
    getch();
}
`;

const LAB02_2 = `#include "stdio.h"
#include "conio.h"
main ()
{
        int a,b;
        char ch;
        printf("Do you want to:\\n");
        printf("Add, Subtract, Multiply, or Divide?\\n");
        printf("Enter first letter: ");
        ch = getch();
        printf("%c\\n",ch);
        printf("Enter first number: ");
        scanf("%d",&a);
        printf("Enter second number: ");
        scanf("%d",&b);
        if((ch=='A')||(ch=='a')) printf("%d",a+b);
        else if((ch=='S')||(ch=='s')) printf("%d",a-b);
        else if((ch=='M')||(ch=='m')) printf("%d",a*b);
        else if((ch=='D')||(ch=='d') && b!=0) printf("%d",a/b);
        getch();
}
`;

const LAB02_5 = `#include "stdio.h"
#include "conio.h"
main ()
{
        int score,temp;
        char grade;
        printf("Enter the test score (0 - 100) : ");
        scanf("%d",&score);
        temp = score / 10;
        switch (temp)
        {
                case 10:
                case 9:  grade = 'A';
                         break;
                case 8:  grade = 'B';
                         break;
                case 7:  grade = 'C';
                         break;
                case 6:  grade = 'D';
                         break;
                default: grade = 'F';
        }
        printf("-The grade is : %c\\n",grade);
        getch();
}
`;

const LAB04_1 = `#include "stdio.h"
#include "conio.h"
void line()
{
    int j;
    for(j=1;j<=13;j++)
        printf(" \\x2d");
    printf("\\n");
}
main()
{
    printf("\\n");
    line();
    printf("\\x7c  I  LOVE  COMPUTER ...  \\x7c\\n");
    line();
    getch();
    return 0;
}
`;

const LAB04_4 = `#include "stdio.h"
#include "conio.h"
void getData(int* a, int* b);
int add(int a, int b);
void printRes(int a, int b, int sum);
main ()
{
    int a,b;
    int sum = 0;
    getData(&a, &b);
    sum = add(a,b);
    printRes(a,b,sum);
    getch();
}
void getData(int* a, int* b)
{   printf("Please enter two integer numbers: ");
    scanf("%d %d",a,b);
}
int add(int a, int b)
{   int sum;
    sum = a + b;
    return sum;
}
void printRes(int a, int b, int sum)
{
    printf("%4d + %4d = %4d\\n",a, b, sum);
}
`;

const LAB04_5 = `#include "stdio.h"
#include "conio.h"
#include "stdlib.h"
int getOption (void)
{
    int option;
    printf ("MENU 1 ADD 2 SUBTRACT 3 MULTIPLY 4 DIVIDE");
    printf ("\\n\\nPlease type your choice ");
    printf ("and key return: ");
    scanf ("%d",&option);
    return option;
}
void getData(int* a, int* b)
{
    printf("Please enter two integer numbers: ");
    scanf("%d %d", a,b);
}
float add(int a, int b)
{
    float sum;
    sum = a + b;
    return sum;
}
float sub(int a, int b)
{
    float dif;
    dif = a - b;
    printf("** In sub result is: %6.2f\\n",dif);
    return dif;
}
float calc(int option, int num1, int num2)
{
    float result;
    switch(option)
    {
        case 1 : result = add(num1, num2);
                 break;
        case 2 : result = sub(num1, num2);
                 break;
        case 3 : result = 3.0;
                 break;
        case 4 : if (num2 == 0.0)
                 {
                     printf("\\n\\a\\aError: ");
                     printf("divide by zero\\n");
                     exit(100);
                 }
                 else
                     result = 4.0;
                 break;
        default: printf("\\aOption not available\\n");
                 exit(101);
    }
    printf("** In calc result is: %6.2f\\n", result);
    return result;
}

main ()
{
    int option;
    int num1, num2;
    float result;

    option = getOption();
    getData(&num1, &num2);
    result = calc(option, num1, num2);
    printf("** In main result is: %6.2f\\n",result);
    getch();
}
`;

describe("NU 303203 Compat Mode: Lab 1-4 programs run with educational warnings", () => {
  it("Lab01-5: scanf returns how many numbers it read before the terminator", () => {
    const r = run(LAB01_5, "1 2 3 \x24");
    expect(codes(r)).toEqual([...NU_HEAD, "warning nu-compat-implicit-main 4"]);
    expect(r.stdout).toBe(
      "\n Enter up to six numbers terminated with a \x24\n Average of 3 numbers = 2.000000 ",
    );
    // The trailing getch() consumed the terminator byte.
    expect(r.stdinRemaining).toBe("");
    expect(r.stdinBufferSnapshots.at(-1)).toMatchObject({
      call: "getch",
      line: 13,
      before: "\x24",
      after: "",
    });
    expect(r.exitCode).toBe(0);
  });

  it("Lab02-2: getch() reads the menu letter without Enter", () => {
    const r = run(LAB02_2, "a\n7\n5\n");
    expect(errors(r)).toEqual([]);
    expect(r.stdout).toBe(
      "Do you want to:\nAdd, Subtract, Multiply, or Divide?\nEnter first letter: a\nEnter first number: Enter second number: 12",
    );
  });

  it("Lab02-2: the manual's && vs || precedence bug divides by zero for 'D'", () => {
    // (ch=='D') || ((ch=='d') && b!=0): the b != 0 guard never applies to an uppercase D.
    const r = run(LAB02_2, "D\n9\n0\n");
    expect(errors(r)).toEqual([expect.objectContaining({ code: "division-by-zero", line: 19 })]);
    expect(run(LAB02_2, "d\n9\n0\n").diagnostics.filter((d) => d.severity === "error")).toEqual([]);
  });

  it("Lab02-5: switch on score / 10, including the out-of-range 110 → F", () => {
    expect(run(LAB02_5, "85\n").stdout).toBe(
      "Enter the test score (0 - 100) : -The grade is : B\n",
    );
    expect(run(LAB02_5, "110\n").stdout).toBe(
      "Enter the test score (0 - 100) : -The grade is : F\n",
    );
  });

  it("Lab04-1: \\x2d and \\x7c hex escapes draw the frame", () => {
    const r = run(LAB04_1);
    expect(errors(r)).toEqual([]);
    const rule = `${" -".repeat(13)}\n`;
    expect(r.stdout).toBe(`\n${rule}|  I  LOVE  COMPUTER ...  |\n${rule}`);
  });

  it("Lab04-4: getData fills main's variables through int* parameters", () => {
    const r = run(LAB04_4, "12 30");
    expect(codes(r)).toEqual([...NU_HEAD, "warning nu-compat-implicit-main 6"]);
    expect(r.stdout).toBe("Please enter two integer numbers:   12 +   30 =   42\n");
  });

  it("Lab04-5: exit(100) on divide by zero keeps the \\a bells and reports status 100", () => {
    const r = run(LAB04_5, "4\n9 0\n");
    expect(codes(r)).toEqual([
      ...NU_HEAD,
      "warning nu-compat-quoted-header 3",
      "warning nu-compat-implicit-main 58",
    ]);
    expect(r.stdout).toBe(
      "MENU 1 ADD 2 SUBTRACT 3 MULTIPLY 4 DIVIDE\n\nPlease type your choice and key return: Please enter two integer numbers: \n\x07\x07Error: divide by zero\n",
    );
    expect(r.exitCode).toBe(100);
    expect(r.terminatedByGuard).toBeNull();
    expect(run(LAB04_5, "9\n1 2\n").exitCode).toBe(101);
    expect(run(LAB04_5, "2\n5 7\n").stdout).toContain(
      "** In sub result is:  -2.00\n** In calc result is:  -2.00\n** In main result is:  -2.00\n",
    );
  });
});

describe("strict ISO C mode (the default) rejects the lab idioms with a way forward", () => {
  it("rejects implicit-int main() and suggests int main(void) or Compat Mode", () => {
    const r = runCpp({
      executionProfile: "standard-c",
      sourceCode: '#include <stdio.h>\nmain()\n{\n  printf("hi");\n}\n',
    });
    expect(errors(r)).toEqual([
      expect.objectContaining({
        code: "implicit-main",
        line: 2,
        message: expect.stringContaining("int main(void)"),
      }),
    ]);
  });

  it("rejects conio.h and getch() with the getchar() equivalent", () => {
    const withHeader = run(
      '#include <stdio.h>\n#include "conio.h"\nint main(void) { return 0; }\n',
      "",
      "strict",
    );
    expect(errors(withHeader)).toEqual([
      expect.objectContaining({
        code: "unsupported-header",
        line: 2,
        message: expect.stringContaining("getchar()"),
      }),
    ]);
    const call = run(
      "#include <stdio.h>\nint main(void) {\n  getch();\n  return 0;\n}\n",
      "",
      "strict",
    );
    expect(errors(call)).toEqual([
      expect.objectContaining({
        code: "implicit-declaration",
        line: 3,
        message: expect.stringContaining("Compat Mode"),
      }),
    ]);
  });

  it('accepts #include "stdio.h" silently, as gcc does', () => {
    const r = run(
      '#include "stdio.h"\nint main(void) {\n  printf("ok");\n  return 0;\n}\n',
      "",
      "strict",
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("ok");
  });

  it("Compat Mode still requires a return type on every function other than main", () => {
    const r = run(
      '#include "stdio.h"\nhelper() { return 1; }\nint main(void) { return helper(); }\n',
    );
    expect(errors(r)[0]).toMatchObject({ code: "syntax", line: 2 });
  });

  it("Compat Mode never brings the console idioms to arduino-esp32 sketches", () => {
    const sketch = (sourceCode: string) =>
      runCpp({ executionProfile: "arduino-esp32", sourceCode, compatMode: "nu-303203" });
    for (const include of ['"conio.h"', "<conio.h>"]) {
      const r = sketch(`#include ${include}\nvoid setup() {}\nvoid loop() {}\n`);
      expect(r.diagnostics).toEqual([
        expect.objectContaining({
          severity: "error",
          code: "unsupported-header",
          line: 1,
          message: expect.stringContaining("Serial.read()"),
        }),
      ]);
    }
    expect(codes(sketch("void setup() { getch(); }\nvoid loop() {}\n"))).toEqual([
      "error wrong-profile 1",
    ]);
    expect(errors(sketch("void setup() {}\nvoid loop() {}\nmain() {}\n"))[0]?.code).toBe(
      "implicit-main",
    );
  });

  it("getch() returns 0 at end of input so a trailing getch() ends cleanly", () => {
    const r = run(
      '#include <stdio.h>\n#include <conio.h>\nint main(void) {\n  printf("%d", getch());\n  return 0;\n}\n',
    );
    expect(codes(r)).toEqual(["warning nu-compat-conio 2"]);
    expect(r.stdout).toBe("0");
  });
});

describe("W5-19 implicit-main wording", () => {
  it("says C11/C23 require the return type and that return 0; is a convention, not a rule", () => {
    expect(NU_COMPAT.implicitMain).toContain("require it to be written: 'int main(void)'");
    expect(NU_COMPAT.implicitMain).toContain("'return 0;' is optional");
    expect(
      run(LAB04_4, "1 2").diagnostics.find((d) => d.code === "nu-compat-implicit-main")?.message,
    ).toBe(NU_COMPAT.implicitMain);
  });
});

const LAB06_3 = `#include <Wire.h>
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 20, 4);

int ENA = D3;
int IN1 = D5;
int IN2 = D6;
int speed, duty;

void setup() {
    pinMode(ENA, OUTPUT);
    pinMode(IN1, OUTPUT);
    pinMode(IN2, OUTPUT);
    lcd.begin();
    lcd.backlight();
}
void loop() {
    for(speed=0; speed<1024; speed += 255) {
        digitalWrite(IN1, HIGH);
        digitalWrite(IN2, LOW);
        analogWrite(ENA, speed);
        duty = map(speed, 0, 1023, 0, 100);
        lcd.setCursor(0, 2);
        lcd.print("%Duty Cycle = ");
        lcd.setCursor(14, 2);
        lcd.print(duty);
        lcd.setCursor(0, 3);
        lcd.print("Direction = CW");
        delay(5000);
        lcd.clear();
    }
}
`;

const LAB07_1 = `int LDR = A0;
int data_LDR;
void setup() {
  Serial.begin(9600);
}
void loop() {
  data_LDR = analogRead(LDR);
  Serial.println(data_LDR);
  delay(500);
}
`;

describe("NU 303203 Compat Mode: dual-board NodeMCU V.3 sketches on arduino-esp32", () => {
  const sketch = (
    sourceCode: string,
    hardwareInputs: HardwareInputs = { maxLoopIterations: 1 },
    compatMode: CompatMode = "nu-303203",
  ) => runCpp({ executionProfile: "arduino-esp32", sourceCode, hardwareInputs, compatMode });
  const setup = (body: string, mode?: CompatMode) =>
    sketch(`void setup() {\n${body}\n}\nvoid loop() {}\n`, undefined, mode);
  const ledc = (r: RunResult) => (r.hardwareEvents ?? []).filter((e) => e.device === "ledc");

  it("maps D0 to D8 and A0 to their GPIO, with one note per label", () => {
    const labels = ["D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "A0"];
    const body = `Serial.begin(9600);\n${labels.map((l) => `Serial.println(${l});`).join("\n")}\nSerial.println(D0 + D1);`;
    const r = setup(body);
    expect(r.stdout.trim().split("\r\n")).toEqual(
      ["16", "5", "4", "0", "2", "14", "12", "13", "15", "34", "21"],
    );
    expect(codes(r)).toEqual(labels.map((_, i) => `warning nu-compat-pin-alias ${i + 3}`));
    const cautioned = labels.filter((_, i) => r.diagnostics[i]?.message.includes("strapping pin"));
    // D3, D4 and D8 strap both chips; GPIO 5 and GPIO 12 strap the ESP32 only.
    expect(cautioned).toEqual(["D1", "D3", "D4", "D6", "D8"]);
    expect(r.diagnostics[3]?.message).toContain("GPIO 0");
  });

  it("lets a sketch's own #define of a label win, silently", () => {
    const r = sketch(
      "#define D1 23\nvoid setup() { pinMode(D1, OUTPUT); }\nvoid loop() {}\n",
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.pinTelemetry[0]?.pin).toBe(23);
  });

  it.each([
    [0, "0"],
    [2048, "512"],
    [4095, "1023"],
    [9999, "1023"],
  ])("Lab07-1: a 12-bit level of %i reads %s on the 10-bit A0", (level, printed) => {
    const r = sketch(LAB07_1, { maxLoopIterations: 3, analogLevels: { 34: level } });
    expect(r.stdout).toBe(`${printed}\r\n`.repeat(3));
    expect(codes(r)).toEqual(["warning nu-compat-pin-alias 1", "warning nu-compat-adc10 7"]);
  });

  it("reports the 10-bit lesson once over several reads, and leaves other ADC pins at 12 bits", () => {
    const r = sketch(
      "void setup() {\nSerial.begin(9600);\nSerial.println(analogRead(A0));\nSerial.println(analogRead(A0));\nSerial.println(analogRead(35));\n}\nvoid loop() {}\n",
      { maxLoopIterations: 1, analogLevels: { 34: 4095, 35: 4095 } },
    );
    expect(r.stdout).toBe("1023\r\n1023\r\n4095\r\n");
    expect(r.diagnostics.filter((d) => d.code === "nu-compat-adc10")).toHaveLength(1);
  });

  it("Lab06-3: analogWrite drives a 10-bit LEDC channel and the 20x4 LCD takes row 3", () => {
    const r = sketch(LAB06_3, { maxLoopIterations: 2 });
    expect(codes(r)).toEqual([
      "warning nu-compat-pin-alias 5",
      "warning nu-compat-pin-alias 6",
      "warning nu-compat-pin-alias 7",
      "warning nu-compat-analog-write 21",
    ]);
    const events = ledc(r);
    expect(events[0]).toMatchObject({ op: "attach", pin: 0, frequency: 5000, resolutionBits: 10 });
    // One attach for the whole run, then one write per call.
    expect(events.slice(1).map((e) => (e.op === "write" ? e.duty : e.op))).toEqual([
      0, 255, 510, 765, 1020, 0, 255, 510, 765, 1020,
    ]);
    const lcd = (r.hardwareEvents ?? []).filter((e) => e.device === "lcd");
    expect(lcd[0]).toMatchObject({ op: "begin", address: 0x27 });
    expect(lcd).toContainEqual(expect.objectContaining({ op: "setCursor", column: 0, row: 3 }));
  });

  it("clamps a duty outside 0 to 1023 with a warning", () => {
    const r = setup("analogWrite(18, 1024);\nanalogWrite(18, -1);\nanalogWrite(18, 1023);");
    expect(codes(r)).toEqual([
      "warning nu-compat-analog-write 2",
      "warning nu-compat-pwm-range 2",
      "warning nu-compat-pwm-range 3",
    ]);
    expect(ledc(r).flatMap((e) => (e.op === "write" ? [e.duty] : []))).toEqual([1023, 0, 1023]);
  });

  it("attaches again after pinMode or ledcAttach takes the pin back", () => {
    const r = setup(
      "analogWrite(18, 1);\npinMode(18, OUTPUT);\nanalogWrite(18, 2);\nledcAttach(18, 5000, 8);\nanalogWrite(18, 3);",
    );
    expect(ledc(r).map((e) => (e.op === "attach" ? e.resolutionBits : `=${e.duty}`))).toEqual([
      10, "=1", 10, "=2", 8, 10, "=3",
    ]);
  });

  it("drives nothing on an input-only pin", () => {
    const r = setup("analogWrite(A0, 512);");
    expect(codes(r)).toContain("warning ledc-pin 2");
    expect(ledc(r)).toEqual([]);
  });

  it("strict mode keeps 12-bit reads and rejects the labels and analogWrite with a way forward", () => {
    for (const label of ["D1", "A0"])
      expect(errors(setup(`pinMode(${label}, INPUT);`, "strict"))).toHaveLength(1);
    const write = setup("analogWrite(18, 512);", "strict");
    expect(write.diagnostics).toEqual([
      expect.objectContaining({
        severity: "error",
        code: "analog-write",
        line: 2,
        message: expect.stringMatching(/ledcAttach.*ledcWrite.*NU 303203 Compat Mode/),
      }),
    ]);
    const read = sketch(
      LAB07_1.replace("A0", "34"),
      { maxLoopIterations: 1, analogLevels: { 34: 4095 } },
      "strict",
    );
    expect(read.stdout).toBe("4095\r\n");
    expect(read.diagnostics).toEqual([]);
  });
});
