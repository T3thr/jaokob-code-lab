#include <stdio.h>

void line(int width) {
    for (int j = 1; j <= width; j++) {
        printf("-");
    }
    printf("\n");
}

int main(void) {
    int width = 0;
    scanf("%d", &width);

    line(width);
    printf("Lab 4\n");
    line(width);
    return 0;
}
