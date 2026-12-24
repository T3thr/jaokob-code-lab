/*
 * รหัสลับแบบเลื่อนตัวอักษร ป้อนระยะเลื่อนแล้วตามด้วยคำตัวพิมพ์ใหญ่
 *   3 NU     ต้องได้ QX
 *   3 XYZ    ต้องได้ ABC    เลยตัว Z แล้ววนกลับมาที่ A
 */
#include <stdio.h>

int main(void) {
    int shift = 0;
    char c = ' ';
    scanf("%d", &shift);

    while (scanf(" %c", &c) == 1) {
        if (c >= 'A' && c <= 'Z') {
            /* TODO: X + 3 เลย Z ไปเป็น [ ใช้ % 26 พากลับมาต้นแถว */
            c = c + shift;
        }
        printf("%c", c);
    }
    printf("\n");
    return 0;
}
