/*
 * ป้อน 3   ต้องได้   Pay 240 baht
 * ป้อน 0   ต้องได้   Choose 1-6 tickets
 * ป้อน two ต้องได้   Input error
 */
#include <stdio.h>

#define PRICE 80
#define MAX_TICKETS 6

int main(void) {
    int tickets = 0;

    /* TODO 1: ตรวจว่า scanf อ่านได้ */
    scanf("%d", &tickets);

    /* TODO 2: ปฏิเสธจำนวนที่น้อยกว่า 1
       หรือมากกว่า MAX_TICKETS */

    printf("Pay %d baht\n", tickets * PRICE);
    return 0;
}
