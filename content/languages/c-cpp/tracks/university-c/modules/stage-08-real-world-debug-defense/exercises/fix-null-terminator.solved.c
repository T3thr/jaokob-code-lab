#include <stdio.h>
#include <string.h>

int main(void) {
    char src[16];
    char dst[6];
    if (scanf("%15s", src) != 1) {
        return 0;
    }
    strncpy(dst, src, sizeof(dst) - 1);
    dst[sizeof(dst) - 1] = '\0';
    printf("dst=[%s]\n", dst);
    return 0;
}
