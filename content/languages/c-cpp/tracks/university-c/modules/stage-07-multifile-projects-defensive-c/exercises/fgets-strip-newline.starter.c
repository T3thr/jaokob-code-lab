#include <stdio.h>
#include <string.h>

int main(void) {
    char name[32];
    if (fgets(name, sizeof(name), stdin) == NULL) {
        printf("empty\n");
        return 0;
    }
    /* TODO: ตัด '\n' และ '\r' ท้ายสตริงออก */
    if (name[0] == '\0') {
        printf("empty\n");
        return 0;
    }
    printf("[%s] len=%zu\n", name, strlen(name));
    return 0;
}
