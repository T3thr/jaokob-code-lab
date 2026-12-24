#include <stdio.h>

#define MAX_SCORE 40

int main(void) {
    float score = 17.0f;
    float percent = score * 100 / MAX_SCORE;

    printf("Score   : %.2f / %d\n", score, MAX_SCORE);
    printf("Percent : %.2f%%\n", percent);
    return 0;
}
