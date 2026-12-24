#include <stdio.h>

#define PERM_TRANSFER (1 << 2)
#define FLAG_LOCKED (1 << 3)

int main(void) {
    int flags = 0;
    if (scanf("%d", &flags) != 1 || flags < 0 || flags > 15) {
        printf("Input error\n");
        return 1;
    }

    flags = flags | FLAG_LOCKED;
    printf("lock     0x%X\n", flags);

    flags = flags & ~FLAG_LOCKED;
    printf("unlock   0x%X\n", flags);

    flags = flags ^ PERM_TRANSFER;
    printf("transfer 0x%X\n", flags);
    return 0;
}
