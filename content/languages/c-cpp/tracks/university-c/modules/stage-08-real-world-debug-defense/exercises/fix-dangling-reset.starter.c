#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int *p = (int *)malloc(sizeof(int));
    if (p == NULL) {
        return 0;
    }
    *p = 42;
    printf("before=%d\n", *p);
    free(p);
    /* TODO: ตั้ง p = NULL หลัง free เพื่อกัน dangling pointer และ use-after-free */
    if (p != NULL) {
        printf("after=%d\n", *p);
    } else {
        printf("after=SAFE\n");
    }
    return 0;
}
