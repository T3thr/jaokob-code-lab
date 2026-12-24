/*
 * พิมพ์อักขระตามด้วยช่องว่างหนึ่งช่อง แถวละ 10 ตัว
 * แล้วบอกจำนวนทั้งหมดในบรรทัดสุดท้าย เช่น Total 95
 */
#include <stdio.h>

int main(void) {
    int count = 0;

    /* TODO 1: ให้วนตั้งแต่ 32 ถึง 126 */
    for (int code = 32; code <= 41; code++) {
        printf("%c ", code);
        count++;
        /* TODO 2: ครบ 10 ตัวเมื่อไร ขึ้นบรรทัดใหม่ */
    }
    printf("\nTotal %d\n", count);
    return 0;
}
