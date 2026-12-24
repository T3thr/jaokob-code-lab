#include <stdio.h>

#define PERM_DEPOSIT (1 << 0)
#define PERM_WITHDRAW (1 << 1)
#define PERM_TRANSFER (1 << 2)
#define FLAG_LOCKED (1 << 3)

int main(void) {
    int flags = 0;
    if (scanf("%d", &flags) != 1) {
        printf("Input error\n");
        return 1;
    }

    printf("deposit  %d\n", (flags & PERM_DEPOSIT) != 0);
    printf("withdraw %d\n", (flags & PERM_WITHDRAW) != 0);
    printf("transfer %d\n", (flags & PERM_TRANSFER) != 0);
    printf("locked   %d\n", (flags & FLAG_LOCKED) != 0);
    return 0;
}
