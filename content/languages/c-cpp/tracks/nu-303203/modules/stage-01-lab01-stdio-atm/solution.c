/*
 * ตู้ ATM แตกธนบัตร · เฉลย
 * ต่อยอดจากการทดลองที่ 1-7: เพิ่มเงินที่ตู้จ่ายไม่ได้ และกันอินพุตที่ไม่ใช่ตัวเลข
 */
#include <stdio.h>

int main(void) {
    int x = 0;

    printf("Input : ");
    if (scanf("%d", &x) != 1) {
        printf("\nInput error: please type a whole number\n");
        return 1;
    }

    /* แต่ละขั้น: หารเพื่อนับใบ แล้วเก็บเศษส่งให้ธนบัตรที่เล็กกว่า */
    int B1000 = x / 1000;
    int m = x % 1000;
    int B500 = m / 500;
    m = m % 500;
    int B100 = m / 100;
    m = m % 100;

    printf("B1000 = %d\n", B1000);
    printf("B500 = %d\n", B500);
    printf("B100 = %d\n", B100);
    printf("Left = %d\n", m);
    return 0;
}
