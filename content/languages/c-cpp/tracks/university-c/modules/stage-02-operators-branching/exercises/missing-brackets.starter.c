/*
 * ป้อน D 20 6 ต้องได้   3
 * ป้อน D 20 0 ต้องได้   Cannot do that
 */
#include <stdio.h>

int main(void) {
    char op = '?';
    int a = 0, b = 0;
    if (scanf(" %c %d %d", &op, &a, &b) != 3) {
        printf("Input error\n");
        return 1;
    }

    /* TODO: && ทำก่อน || แล้ว b != 0 คุมใครอยู่ */
    if (op == 'D' || op == 'd' && b != 0) {
        printf("%d\n", a / b);
    } else {
        printf("Cannot do that\n");
    }
    return 0;
}
