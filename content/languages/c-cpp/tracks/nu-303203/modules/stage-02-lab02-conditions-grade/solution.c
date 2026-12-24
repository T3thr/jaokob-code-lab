/*
 * เครื่องคิดเลขสี่ปุ่ม · เฉลย
 * แบบฝึกหัดท้ายการทดลองที่ 2 ข้อ 1 พร้อมกันการหารด้วยศูนย์
 */
#include <stdio.h>

int main(void) {
    int a = 0, b = 0;
    char ch = ' ';

    printf("Do you want to:\n");
    printf("Add, Subtract, Multiply, or Divide ?\n");
    printf("Enter first letter: ");
    scanf(" %c", &ch);
    printf("Enter first number: ");
    int gotA = scanf("%d", &a);
    printf("Enter second number: ");
    int gotB = scanf("%d", &b);
    if (gotA != 1 || gotB != 1) {
        printf("\nInput error: please type whole numbers\n");
        return 1;
    }

    if (ch == 'A' || ch == 'a') {
        printf("%d\n", a + b);
    } else if (ch == 'S' || ch == 's') {
        printf("%d\n", a - b);
    } else if (ch == 'M' || ch == 'm') {
        printf("%d\n", a * b);
    } else if (ch == 'D' || ch == 'd') {
        if (b == 0) {
            printf("cannot divide by zero\n");
        } else {
            printf("%d\n", a / b);
        }
    } else {
        printf("The operation cannot be DONE\n");
    }
    return 0;
}
