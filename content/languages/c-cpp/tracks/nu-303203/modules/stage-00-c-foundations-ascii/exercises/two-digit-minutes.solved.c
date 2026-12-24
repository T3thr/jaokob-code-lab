#include <stdio.h>

int main(void) {
    int tens = getchar();
    int ones = getchar();

    /* '9' - '0' = 57 - 48 = 9 */
    int minutes = (tens - '0') * 10 + (ones - '0');

    printf("%d min = %d h %d min\n", minutes, minutes / 60, minutes % 60);
    return 0;
}
