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
    p = NULL;
    if (p != NULL) {
        printf("after=%d\n", *p);
    } else {
        printf("after=SAFE\n");
    }
    return 0;
}
