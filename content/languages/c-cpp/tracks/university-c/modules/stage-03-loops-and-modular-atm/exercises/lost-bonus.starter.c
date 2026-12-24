/*
 * ป้อน 72 5 ต้องได้
 *   inside 77
 *   main   77
 */
#include <stdio.h>

int addBonus(int score, int bonus);

int main(void) {
    int score = 0, bonus = 0;
    if (scanf("%d %d", &score, &bonus) != 2) {
        printf("Input error\n");
        return 1;
    }

    addBonus(score, bonus);   /* TODO: ค่าที่คืนมาไปไหน */
    printf("main   %d\n", score);
    return 0;
}

int addBonus(int score, int bonus) {
    score = score + bonus;
    if (score > 100) {
        score = 100;
    }
    printf("inside %d\n", score);
    return score;
}
