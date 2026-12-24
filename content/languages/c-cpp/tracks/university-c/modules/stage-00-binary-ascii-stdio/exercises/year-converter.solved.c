#include <stdio.h>

int main(void) {
    int thaiYear = 0;
    scanf("%d", &thaiYear);

    int commonYear = thaiYear - 543;

    printf("%d BE = %d CE\n", thaiYear, commonYear);
    return 0;
}
