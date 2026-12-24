/*
 * ป้อน 11 (1011) ต้องได้
 *   deposit  1
 *   withdraw 1
 *   transfer 0
 *   locked   1
 */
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
    /* TODO: ทำอีกสามสิทธิ์แบบบรรทัดบน */
    printf("withdraw %d\n", 0);
    printf("transfer %d\n", 0);
    printf("locked   %d\n", 0);
    return 0;
}
