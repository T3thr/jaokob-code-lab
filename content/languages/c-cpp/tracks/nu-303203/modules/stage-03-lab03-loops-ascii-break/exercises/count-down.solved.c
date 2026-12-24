#include <stdio.h>

int main(void) {
    int n = 0;
    scanf("%d", &n);

    while (n > 0) {
        printf("%d ", n);
        n--;
    }
    printf("Go!\n");
    return 0;
}
