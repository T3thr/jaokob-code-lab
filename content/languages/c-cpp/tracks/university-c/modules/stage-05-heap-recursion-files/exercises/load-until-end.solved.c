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
    while (count < max && scanf("%d", &out[count]) == 1) {
        count++;
    }
    return count;
}
