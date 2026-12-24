/*
 * เครื่องคิดเลขแยกโมดูล · เฉลย
 * แบบฝึกหัดท้ายการทดลองที่ 4 ข้อ 2 (ต่อยอดจาก Lab04-5)
 */
#include <stdio.h>

int getOption(void);
int getData(int *a, int *b);
float add(int a, int b);
float sub(int a, int b);
float mul(int a, int b);
float dvd(int a, int b);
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

float mul(int a, int b) {
    return a * b;
}

/* แปลงเป็น float ก่อนหาร ไม่อย่างนั้นเศษหายตั้งแต่ตอนหาร */
float dvd(int a, int b) {
    return (float)a / b;
}

/* คืน 1 ถ้าคำนวณได้และเขียนผลลง *result แล้ว คืน 0 ถ้าทำไม่ได้ */
int calc(int option, int num1, int num2, float *result) {
    switch (option) {
        case 1: *result = add(num1, num2); break;
        case 2: *result = sub(num1, num2); break;
        case 3: *result = mul(num1, num2); break;
        case 4:
            if (num2 == 0) {
                printf("Error: divide by zero\n");
                return 0;
            }
            *result = dvd(num1, num2);
            break;
        default:
            printf("Option not available\n");
            return 0;
    }
    return 1;
}
