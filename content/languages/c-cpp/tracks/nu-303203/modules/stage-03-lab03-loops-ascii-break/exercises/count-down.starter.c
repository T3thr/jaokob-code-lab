/*
 * นับถอยหลังด้วย while
 *   ป้อน 3 ต้องได้ 3 2 1 Go!
 *   ป้อน 0 ต้องได้ Go! ทันที
 */
#include <stdio.h>

int main(void) {
    int n = 0;
    scanf("%d", &n);

    /* TODO: ลูปนี้พิมพ์แค่รอบเดียว เพราะมี break คั่นไว้กันค้าง
       ลบ break แล้วเติมบรรทัดที่ทำให้ n เข้าใกล้ 0 ทุกรอบ */
    while (n > 0) {
        printf("%d ", n);
        break;
    }
    printf("Go!\n");
    return 0;
}
