/*
 * แปลงตัวพิมพ์ใหญ่เป็นตัวพิมพ์เล็กจนกว่าจะสั่งหยุด
 * (แบบฝึกหัดท้ายการทดลองที่ 3 ข้อ 1)
 *
 *   Please enter a character (A-Z) :
 *   Input character is: A
 *   Output character is: a
 *   Do you want to continue? (Y/N) :
 */
#include <stdio.h>

int main(void) {
    char letter = ' ';
    char answer = 'y';

    do {
        printf("Please enter a character (A-Z) :\n");
        if (scanf(" %c", &letter) != 1) {
            break;   /* อินพุตหมด ออกจากลูปทันที */
        }
        printf("Input character is: %c\n", letter);

        /* TODO 1: ตอนนี้พิมพ์ตัวเดิมกลับไป
           ถ้าอยู่ในช่วง 'A' ถึง 'Z' ให้พิมพ์ตัวเล็กคู่กัน
           ถ้าไม่อยู่ ให้พิมพ์ Not an uppercase letter (A-Z) */
        printf("Output character is: %c\n", letter);

        printf("Do you want to continue? (Y/N) :");
        if (scanf(" %c", &answer) != 1) {
            break;
        }
        printf("\n");

        /* TODO 2: ผู้ใช้ตอบ Y ตัวใหญ่แล้วโปรแกรมเลิกทำงาน
           แก้เงื่อนไขให้หยุดเฉพาะตอนตอบ n หรือ N */
    } while (answer == 'y');
    return 0;
}
