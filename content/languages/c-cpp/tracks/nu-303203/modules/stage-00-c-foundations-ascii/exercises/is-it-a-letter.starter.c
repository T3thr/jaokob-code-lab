/*
 * ตอบ 1 ถ้าอักขระที่ป้อนเป็นตัวอักษรอังกฤษ ไม่ว่าใหญ่หรือเล็ก
 * ตอบ 0 ถ้าเป็นอย่างอื่น
 */
#include <stdio.h>

int main(void) {
    int code = getchar();

    int isUpper = code >= 'A' && code <= 'Z';
    int isLower = 0;                 /* TODO 1: ช่วง 'a' ถึง 'z' */
    int isLetter = isUpper;          /* TODO 2: ใหญ่ หรือ เล็ก */

    printf("Letter: %d\n", isLetter);
    return 0;
}
