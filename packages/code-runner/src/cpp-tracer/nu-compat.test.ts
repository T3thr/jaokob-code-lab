// NU 303203 lab-manual programs (FR-P2-RUN-002): accepted with educational warnings in Compat Mode,
// rejected with an actionable error in the default strict ISO C mode.
import { describe, expect, it } from "vitest";
import { NU_COMPAT } from "../core/nu-compat.ts";
import type { CompatMode, RunResult } from "../core/port.ts";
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

  it("Compat Mode has no effect on arduino-esp32 sketches", () => {
    const r = runCpp({
      executionProfile: "arduino-esp32",
      sourceCode: '#include "conio.h"\nvoid setup() {}\nvoid loop() {}\n',
      compatMode: "nu-303203",
    });
    expect(errors(r)).toEqual([expect.objectContaining({ code: "unsupported-header", line: 1 })]);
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
