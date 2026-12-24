/*
 * ป้อน Somchai ต้องได้
 *   S -> s
 *   83 + 32 = 115
 * ห้ามเขียนเลข 32 ลงในโค้ด ให้ C ลบรหัสให้เอง
 */
#include <stdio.h>

int main(void) {
    char name[32] = "";
    if (scanf("%31s", name) != 1) {
        return 1;
    }

    int gap = 0;   /* TODO: ระยะห่างของตัวเล็กกับตัวใหญ่ */

    printf("%c -> %c\n", name[0], name[0] + gap);
    printf("%d + %d = %d\n", name[0], gap, name[0] + gap);
    return 0;
}
