/*
 * ตอนนี้พิมพ์แค่ตัวอักษร
 * แก้ printf บรรทัดเดียวให้ได้แบบนี้เมื่อป้อน S
 *   S = 83 = 0x53
 */
#include <stdio.h>

int main(void) {
    int code = getchar();
    printf("%c\n", code);
    return 0;
}
