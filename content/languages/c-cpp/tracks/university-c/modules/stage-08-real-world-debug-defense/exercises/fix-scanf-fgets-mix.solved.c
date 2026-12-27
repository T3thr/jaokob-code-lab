#include <stdio.h>
#include <string.h>

int main(void) {
    int id = 0;
    char label[32];
    if (scanf("%d", &id) != 1) {
        return 0;
    }
    int ch = getchar();
    while (ch != '\n' && ch != EOF) {
        ch = getchar();
    }
    if (fgets(label, sizeof(label), stdin) == NULL) {
        return 0;
    }
    int len = (int)strlen(label);
    while (len > 0 && (label[len - 1] == '\n' || label[len - 1] == '\r')) {
        label[len - 1] = '\0';
        len--;
    }
    printf("id=%d label=[%s]\n", id, label);
    return 0;
}
