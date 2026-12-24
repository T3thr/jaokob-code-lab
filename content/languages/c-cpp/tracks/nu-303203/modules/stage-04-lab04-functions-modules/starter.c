/*
 * เครื่องคิดเลขแยกโมดูล (แบบฝึกหัดท้ายการทดลองที่ 4 ข้อ 2)
 * ต่อยอดจาก Lab04-5 ที่สมุดทิ้งข้อ 3 กับ 4 ไว้เป็น 3.0 และ 4.0
 *
 * main, getOption, getData, add และ sub ทำงานถูกแล้ว ไม่ต้องแก้
 */
#include <stdio.h>

int getOption(void);
int getData(int *a, int *b);
float add(int a, int b);
float sub(int a, int b);
/* TODO 1: เพิ่มต้นแบบของ mul และ dvd */
int calc(int option, int num1, int num2, float *result);

int main(void) {
    int num1 = 0, num2 = 0;
    float result = 0;

    int option = getOption();
    if (getData(&num1, &num2) != 2) {
        printf("\nInput error: please type two whole numbers\n");
        return 1;
    }
    if (calc(option, num1, num2, &result)) {
        printf("** In main result is: %6.2f\n", result);
    }
    return 0;
}

int getOption(void) {
    int option = 0;
    printf("1. ADD  2. SUBTRACT  3. MULTIPLY  4. DIVIDE\n");
    printf("Please type your choice: ");
    scanf("%d", &option);
    return option;
}

/* a กับ b เป็นที่อยู่อยู่แล้ว จึงไม่ต้องใส่ & ซ้ำ */
int getData(int *a, int *b) {
    printf("Please enter two integer numbers: ");
    return scanf("%d %d", a, b);
}

float add(int a, int b) {
    return a + b;
}

float sub(int a, int b) {
    return a - b;
}

/* TODO 2: เขียน mul (คูณ) และ dvd (หารแบบไม่ทิ้งเศษ) */

/* คืน 1 ถ้าคำนวณได้และเขียนผลลง *result แล้ว คืน 0 ถ้าทำไม่ได้ */
int calc(int option, int num1, int num2, float *result) {
    switch (option) {
        case 1: *result = add(num1, num2); break;
        case 2: *result = sub(num1, num2); break;
        /* TODO 3: เรียก mul กับ dvd แทนค่าที่สมุดใส่ไว้ชั่วคราว
           ก่อนหารต้องตรวจ num2 ถ้าเป็น 0
           ให้พิมพ์ Error: divide by zero แล้ว return 0 */
        case 3: *result = 3.0; break;
        case 4: *result = 4.0; break;
        /* TODO 4: เลขอื่นให้พิมพ์ Option not available แล้ว return 0 */
    }
    return 1;
}
