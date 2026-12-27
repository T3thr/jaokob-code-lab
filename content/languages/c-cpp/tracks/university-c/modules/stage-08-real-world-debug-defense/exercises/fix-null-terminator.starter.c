#include <stdio.h>
#include <string.h>

int main(void) {
    char src[16];
    char dst[6];
    if (scanf("%15s", src) != 1) {
        return 0;
    }
    /* บั๊ก: strncpy ไม่เติม '\0' เมื่อต้นทางยาว >= 6 */
    strncpy(dst, src, sizeof(dst));
    printf("dst=[%s]\n", dst);
    return 0;
}
