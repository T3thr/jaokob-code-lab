/*
 * เครื่องคิดเลขสี่ปุ่ม (แบบฝึกหัดท้ายการทดลองที่ 2 ข้อ 1)
 *
 *   Enter first letter: T
 *   Enter first number: 52
 *   Enter second number: 16
 *   The operation cannot be DONE
 */
#include <stdio.h>

int main(void) {
    int a = 0, b = 0;
    char ch = ' ';

    printf("Do you want to:\n");
    printf("Add, Subtract, Multiply, or Divide ?\n");
    printf("Enter first letter: ");
    scanf(" %c", &ch);              /* ช่องว่างหน้า %c ข้าม Enter ที่ค้างในคิว */
    printf("Enter first number: ");
    int gotA = scanf("%d", &a);
    printf("Enter second number: ");
    int gotB = scanf("%d", &b);
    if (gotA != 1 || gotB != 1) {
        printf("\nInput error: please type whole numbers\n");
        return 1;
    }

    /* ให้มาแล้ว: ประตูแรก */
    if (ch == 'A' || ch == 'a') {
        printf("%d\n", a + b);
    }
    /* TODO 1: ต่อ else if สำหรับ S (ลบ) และ M (คูณ) ทั้งตัวใหญ่และตัวเล็ก */

    /* TODO 2: ต่อ else if สำหรับ D ข้างในมี if อีกชั้น
       ถ้า b เป็น 0 ให้พิมพ์ cannot divide by zero */

    /* TODO 3: else ตัวสุดท้าย พิมพ์ The operation cannot be DONE */

    return 0;
}
