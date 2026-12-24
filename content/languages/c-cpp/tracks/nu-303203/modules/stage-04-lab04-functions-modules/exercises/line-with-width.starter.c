/*
 * line() ในสมุดพิมพ์ยาวเท่าเดิมทุกครั้ง
 * แก้ให้รับความยาวเป็นพารามิเตอร์ ป้อน 5 ต้องได้
 *   -----
 *   Lab 4
 *   -----
 */
#include <stdio.h>

/* TODO 1: เปลี่ยน void ในวงเล็บเป็นพารามิเตอร์ int width */
void line(void) {
    for (int j = 1; j <= 13; j++) {
        printf("-");
    }
    printf("\n");
}

int main(void) {
    int width = 0;
    scanf("%d", &width);

    /* TODO 2: ส่ง width เข้าไปทั้งสองครั้ง */
    line();
    printf("Lab 4\n");
    line();
    return 0;
}
