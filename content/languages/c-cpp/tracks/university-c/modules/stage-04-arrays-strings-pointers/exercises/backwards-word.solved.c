#include <stdio.h>
#include <string.h>

int main(void) {
    char word[32] = "";
    if (scanf("%31s", word) != 1) {
        printf("Input error\n");
        return 1;
    }

    int length = (int)strlen(word);

    for (int i = length - 1; i >= 0; i--) {
        printf("%c", word[i]);
    }
    printf(" (%d)\n", length);
    return 0;
}
