#include <stdio.h>

int main(void) {
    int code = getchar();

    int isUpper = code >= 'A' && code <= 'Z';
    int isLower = code >= 'a' && code <= 'z';
    int isLetter = isUpper || isLower;

    printf("Letter: %d\n", isLetter);
    return 0;
}
