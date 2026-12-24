/*
 * ป้อน ABC1234 ต้องได้   [ABC12]
 * กล่อง 6 ช่องเก็บตัวอักษรได้ 5 ตัว
 */
#include <stdio.h>
#include <string.h>

int main(void) {
    char typed[32] = "";
    char plate[6];
    if (scanf("%31s", typed) != 1) {
        printf("Input error\n");
        return 1;
    }

    /* TODO: เหลือที่ให้ '\0' หนึ่งช่อง แล้ววางเอง */
    strncpy(plate, typed, sizeof(plate));

    printf("[%s]\n", plate);
    return 0;
}
