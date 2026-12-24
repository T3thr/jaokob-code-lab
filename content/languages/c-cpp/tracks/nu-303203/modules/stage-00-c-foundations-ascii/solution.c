/*
 * พาสปอร์ตของอักขระ · เฉลย
 * รับอักขระหนึ่งตัว แล้วบอกทุกอย่างที่รู้ได้จากรหัส ASCII ของตัวนั้น
 */
#include <stdio.h>

int main(void) {
    printf("Character: ");
    int code = getchar();

    printf("\n===== ASCII Passport =====\n");

    /* เลขเดียวกัน พิมพ์ได้สามหน้าตา */
    printf("Char    : %c\n", code);
    printf("Decimal : %d\n", code);
    printf("Hex     : 0x%X\n", code);

    /* หลักฐานสิบหกสองหลัก หาเองได้ด้วย / กับ % */
    printf("Digits  : %d and %d\n", code / 16, code % 16);

    /* ตัวถัดไปในตาราง */
    printf("Next    : %c\n", code + 1);

    /* การเปรียบเทียบให้ผลเป็นตัวเลข 1 หรือ 0 */
    printf("Upper   : %d\n", code >= 'A' && code <= 'Z');
    printf("Number  : %d\n", code >= '0' && code <= '9');
    return 0;
}
