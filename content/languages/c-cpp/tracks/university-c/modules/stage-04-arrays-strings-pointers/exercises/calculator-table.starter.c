/*
 * 1 ADD, 2 SUBTRACT, 3 MULTIPLY, 4 DIVIDE
 * ป้อน 4 7 2 ต้องได้   DIVIDE: 3.50
 */
#include <stdio.h>

#define BUTTONS 2

struct Operation {
    const char *name;
    float (*run)(int, int);
};

float add(int a, int b) { return (float)a + b; }
float sub(int a, int b) { return (float)a - b; }
/* TODO 1: เขียน mul และ dvd แบบเดียวกัน */

int main(void) {
    /* TODO 2: เพิ่มแถว แล้วแก้ BUTTONS ให้ตรง */
    struct Operation menu[BUTTONS] = {
        {"ADD", add}, {"SUBTRACT", sub}};
    int option = 0, a = 0, b = 0;

    if (scanf("%d %d %d", &option, &a, &b) != 3) {
        printf("Input error\n");
        return 1;
    }
    if (option < 1 || option > BUTTONS) {
        printf("Option not available\n");
        return 1;
    }
    /* TODO 3: ปุ่ม 4 กับ b เป็น 0 ให้แจ้ง
       Error: divide by zero */
    printf("%s: %.2f\n", menu[option - 1].name,
           menu[option - 1].run(a, b));
    return 0;
}
