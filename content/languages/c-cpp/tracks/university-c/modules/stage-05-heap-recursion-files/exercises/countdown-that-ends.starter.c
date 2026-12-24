/*
 * ป้อน 3 ต้องได้   3 2 1 Go
 */
#include <stdio.h>

void countdown(int n) {
    /* TODO: เมื่อไรที่ตอบได้เลยโดยไม่ต้องเรียกต่อ */
    printf("%d ", n);
    countdown(n - 1);
}

int main(void) {
    int n = 0;
    if (scanf("%d", &n) != 1) {
        printf("Input error\n");
        return 1;
    }
    countdown(n);
    return 0;
}
