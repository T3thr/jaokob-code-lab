/*
 * ต้องการผลแบบนี้
 *   10 20 30 40 50
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
    int *data = malloc(4 * sizeof(int));
    int *bigger = malloc(8 * sizeof(int));
    if (data == NULL || bigger == NULL) {
        free(data);
        free(bigger);
        return 1;
    }
    for (int i = 0; i < 4; i++) {
        data[i] = (i + 1) * 10;
    }

    memcpy(bigger, data, 4);   /* TODO: 4 อะไร */
    free(data);
    data = bigger;
    data[4] = 50;

    for (int i = 0; i < 5; i++) {
        printf("%d%s", data[i], i < 4 ? " " : "\n");
    }
    free(data);
    return 0;
}
