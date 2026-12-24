#include <stdio.h>
#include <stdlib.h>

#define MAX_COUNT 100

void printBackwards(const int *data, int n) {
    if (n == 0) {
        return;
    }
    printBackwards(data + 1, n - 1);
    printf("%d ", data[0]);
}

int main(void) {
    int count = 0;
    if (scanf("%d", &count) != 1 || count < 1 || count > MAX_COUNT) {
        printf("Need 1 to %d numbers\n", MAX_COUNT);
        return 1;
    }

    int *data = malloc(count * sizeof(int));
    if (data == NULL) {
        printf("Out of memory\n");
        return 1;
    }
    for (int i = 0; i < count; i++) {
        if (scanf("%d", &data[i]) != 1) {
            printf("Input error\n");
            free(data);
            return 1;
        }
    }

    printBackwards(data, count);
    printf("\n");
    free(data);
    return 0;
}
