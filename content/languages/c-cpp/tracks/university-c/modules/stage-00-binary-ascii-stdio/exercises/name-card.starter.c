/*
 * ป้อน Malee ต้องได้
 *   Hello, Malee!
 *   First letter: M (77)
 */
#include <stdio.h>

int main(void) {
    char name[32] = "";

    /* TODO 1: รับชื่อด้วย %31s ไม่ต้องมี & หน้า name */

    printf("Hello, %s!\n", name);

    /* TODO 2: พิมพ์อักษรตัวแรกกับรหัสของตัวนั้น */
    printf("First letter: ? (0)\n");
    return 0;
}
