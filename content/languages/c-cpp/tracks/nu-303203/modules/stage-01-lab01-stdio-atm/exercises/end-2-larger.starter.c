/*
 * แบบฝึกหัดท้ายการทดลองที่ 1 ข้อ 2
 *
 *   Enter the first number: 500
 *   Enter the second number: 1200
 *   1200.00 is larger than 500.00
 *
 * โจทย์บอกว่ารับจำนวนเต็ม แต่ภาพตัวอย่างแสดงทศนิยม 2 ตำแหน่ง
 * เราจึงใช้ float ให้ผลตรงกับภาพ และรับเลขทศนิยมได้ด้วย
 */
#include <stdio.h>

int main(void) {
    float a = 0, b = 0;

    printf("Enter the first number: ");
    scanf("%f", &a);
    printf("Enter the second number: ");
    scanf("%f", &b);

    /* TODO 1: ตอนนี้ตอบว่าตัวแรกมากกว่าเสมอ ใช้ if แยกเป็นสองกรณี */
    printf("%.2f is larger than %.2f\n", a, b);

    /* TODO 2: ถ้าเท่ากัน ให้พิมพ์ Both numbers are equal */
    return 0;
}
