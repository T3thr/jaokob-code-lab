/*
 * ป้อน 10 ต้องได้
 *   with tail    10
 *   without tail 45
 * คนที่ i (เริ่มที่ 0) ต้องเดินผ่านคนที่มาก่อน i คน
 */
#include <stdio.h>

int main(void) {
    int n = 0;
    if (scanf("%d", &n) != 1 || n < 0 || n > 50) {
        printf("Need 0 to 50\n");
        return 1;
    }

    int withTail = 0;
    int withoutTail = 0;
    for (int i = 0; i < n; i++) {
        withTail++;
        /* TODO: ลูปซ้อนอีกชั้น นับทีละก้าวที่เดินผ่าน */
    }

    printf("with tail    %d\n", withTail);
    printf("without tail %d\n", withoutTail);
    return 0;
}
