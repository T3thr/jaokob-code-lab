/*
 * ป้อน 3 (0011) ต้องได้
 *   lock     0xB
 *   unlock   0x3
 *   transfer 0x7
 */
#include <stdio.h>

#define PERM_TRANSFER (1 << 2)
#define FLAG_LOCKED (1 << 3)

int main(void) {
    int flags = 0;
    if (scanf("%d", &flags) != 1 || flags < 0 || flags > 15) {
        printf("Input error\n");
        return 1;
    }

    /* TODO: = เฉย ๆ ทับทุกบิต ต้องใช้ | และ & ~ และ ^ */
    flags = FLAG_LOCKED;
    printf("lock     0x%X\n", flags);

    flags = 0;
    printf("unlock   0x%X\n", flags);

    flags = PERM_TRANSFER;
    printf("transfer 0x%X\n", flags);
    return 0;
}
