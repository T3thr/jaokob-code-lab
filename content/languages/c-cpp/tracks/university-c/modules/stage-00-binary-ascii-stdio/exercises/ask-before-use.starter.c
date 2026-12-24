/*
 * ป้อน 3   ต้องได้   3 h = 180 min
 * ป้อน abc ต้องได้   Input error
 * ลองป้อน abc ก่อนแก้ โปรแกรมตอบอะไร เชื่อได้ไหม
 */
#include <stdio.h>

int main(void) {
    int hours = 0;

    /* TODO: ถ้า scanf ไม่ได้คืน 1
       ให้พิมพ์ Input error แล้ว return 1; */
    scanf("%d", &hours);

    printf("%d h = %d min\n", hours, hours * 60);
    return 0;
}
