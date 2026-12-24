/*
 * ป้อน 3 4 y 5 6 N ต้องได้
 *   3 x 4 = 12
 *   5 x 6 = 30
 *   Bye
 */
#include <stdio.h>

int main(void) {
    int a = 0, b = 0;
    char again = 'n';

    /* TODO 1: เปลี่ยนให้วนด้วย do-while */
    if (scanf("%d %d", &a, &b) != 2) {
        printf("Input error\n");
        return 1;
    }
    printf("%d x %d = %d\n", a, b, a * b);

    /* TODO 2: อ่าน again ด้วย " %c"
       ถ้าอ่านไม่ได้ให้ตั้งเป็น 'n' */

    printf("Bye\n");
    return 0;
}
