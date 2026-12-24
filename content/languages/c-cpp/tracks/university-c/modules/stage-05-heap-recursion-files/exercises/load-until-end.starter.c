/*
 * ป้อน 80 90 70 ต้องได้
 *   80 90 70 (3 scores)
 * กล่องรับได้ 4 ค่า ค่าที่ห้าต้องไม่เขียนลงไป
 */
#include <stdio.h>

#define MAX_LOAD 4

int loadScores(int *out, int max);

int main(void) {
    int scores[MAX_LOAD] = {0};
    int count = loadScores(scores, MAX_LOAD);

    for (int i = 0; i < count; i++) {
        printf("%d ", scores[i]);
    }
    printf("(%d scores)\n", count);
    return 0;
}

int loadScores(int *out, int max) {
    int count = 0;
    /* TODO: อ่านทีละค่าลง out[count]
       ตรวจที่ว่างก่อนอ่าน แล้วตรวจว่าอ่านสำเร็จ */
    if (count < max && scanf("%d", &out[count]) == 1) {
        count++;
    }
    return count;
}
