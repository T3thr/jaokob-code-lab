/*
 * ป้อน 5 7 ต้องได้   Sum 12
 * ป้อน 5 x ต้องได้   Input error และไม่มีคำเตือน
 */
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int *pair = malloc(2 * sizeof(int));
    if (pair == NULL) {
        printf("Out of memory\n");
        return 1;
    }

    if (scanf("%d %d", &pair[0], &pair[1]) != 2) {
        printf("Input error\n");
        return 1;   /* TODO: ออกตรงนี้แล้วใครคืนกล่อง */
    }

    printf("Sum %d\n", pair[0] + pair[1]);
    free(pair);
    return 0;
}
