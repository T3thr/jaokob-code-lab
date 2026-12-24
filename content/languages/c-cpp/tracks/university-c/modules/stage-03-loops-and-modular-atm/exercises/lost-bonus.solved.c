#include <stdio.h>

int addBonus(int score, int bonus);

int main(void) {
    int score = 0, bonus = 0;
    if (scanf("%d %d", &score, &bonus) != 2) {
        printf("Input error\n");
        return 1;
    }

    score = addBonus(score, bonus);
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
