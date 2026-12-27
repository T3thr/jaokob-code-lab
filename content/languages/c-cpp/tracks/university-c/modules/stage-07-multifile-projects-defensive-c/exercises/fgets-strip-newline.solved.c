#include <stdio.h>
#include <string.h>

int main(void) {
    char name[32];
    if (fgets(name, sizeof(name), stdin) == NULL) {
        printf("empty\n");
        return 0;
    }
    int len = (int)strlen(name);
    while (len > 0 && (name[len - 1] == '\n' || name[len - 1] == '\r')) {
        name[len - 1] = '\0';
        len--;
    }
    if (name[0] == '\0') {
        printf("empty\n");
        return 0;
    }
    printf("[%s] len=%zu\n", name, strlen(name));
    return 0;
}
