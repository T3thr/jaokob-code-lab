#include <stdio.h>

int main(void) {
    int x1 = 0, x2 = 0;
    char quit = ' ';

    for (;;) {
        printf("Please enter the first number:");
        if (scanf("%d", &x1) != 1) break;
        printf("Please enter the second number:");
        if (scanf("%d", &x2) != 1) break;
        printf("The answer is: %d \n", x1 + x2);

        printf("Do you want to continue? (Y/N):");
        if (scanf(" %c", &quit) != 1) break;
        printf("%c\n", quit);
        if (quit == 'n' || quit == 'N') break;
        printf("\n");
    }
    return 0;
}
