#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int count = 0;
    if (scanf("%d", &count) != 1) {
        return 0;
    }
    int *buf = (int *)malloc(4 * sizeof(int));
    if (buf == NULL) {
        printf("OOM\n");
        return 0;
    }
    if (count < 0 || count > 4) {
        /* บั๊ก: ออกก่อนโดยไม่คืน buf ทำให้เกิด memory leak */
        printf("BAD\n");
        return 0;
    }
    buf[0] = count * 10;
    printf("OK %d\n", buf[0]);
    free(buf);
    buf = NULL;
    return 0;
}
