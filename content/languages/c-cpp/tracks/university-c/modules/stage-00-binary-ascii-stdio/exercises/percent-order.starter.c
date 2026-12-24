/*
 * ต้องการผลแบบนี้
 *   Score   : 17.00 / 40
 *   Percent : 42.50%
 */
#include <stdio.h>

#define MAX_SCORE 40

int main(void) {
    float score = 17.0f;

    /* TODO 1: 100 / MAX_SCORE เป็นจำนวนเต็มทั้งคู่
       เศษจึงหายไปก่อนได้คูณ ลองสลับลำดับ */
    float percent = 100 / MAX_SCORE * score;

    printf("Score   : %.2f / %d\n", score, MAX_SCORE);
    /* TODO 2: พิมพ์เครื่องหมาย % ต่อท้ายตัวเลข */
    printf("Percent : %.2f\n", percent);
    return 0;
}
