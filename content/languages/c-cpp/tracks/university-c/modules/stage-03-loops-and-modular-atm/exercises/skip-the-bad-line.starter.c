/*
 * ป้อน abc แล้ว 12 แล้ว 7 ต้องได้
 *   Not a number
 *   Out of range
 *   Got 7
 */
#include <stdio.h>

int main(void) {
    int n = 0;
    int result = scanf("%d", &n);

    while (result != EOF) {
        if (result == 1 && n >= 1 && n <= 9) {
            printf("Got %d\n", n);
            return 0;
        }
        if (result == 1) {
            printf("Out of range\n");
        } else {
            printf("Not a number\n");
        }

        /* TODO: ทิ้งอักขระที่เหลือจนถึง '\n' หรือ EOF
           แล้วค่อยอ่านใหม่ ถ้าไม่ทิ้ง abc จะค้างที่เดิม */
        return 1;
    }
    printf("No more input\n");
    return 1;
}
