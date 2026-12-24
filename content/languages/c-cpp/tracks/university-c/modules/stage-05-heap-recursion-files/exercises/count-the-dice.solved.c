#include <stdio.h>
#include <stdlib.h>

#define FACES 6

int main(void) {
    int *times = calloc(FACES, sizeof(int));
    if (times == NULL) {
        printf("Out of memory\n");
        return 1;
    }

    int face = 0;
    while (scanf("%d", &face) == 1 && face != 0) {
        if (face >= 1 && face <= FACES) {
            times[face - 1]++;
        }
    }

    for (int i = 0; i < FACES; i++) {
        printf("%d:%d%s", i + 1, times[i], i < FACES - 1 ? " " : "\n");
    }
    free(times);
    return 0;
}
