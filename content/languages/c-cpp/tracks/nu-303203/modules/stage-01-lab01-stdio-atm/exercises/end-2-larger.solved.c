#include <stdio.h>

int main(void) {
    float a = 0, b = 0;

    printf("Enter the first number: ");
    scanf("%f", &a);
    printf("Enter the second number: ");
    scanf("%f", &b);

    if (a > b) {
        printf("%.2f is larger than %.2f\n", a, b);
    }
    if (b > a) {
        printf("%.2f is larger than %.2f\n", b, a);
    }
    if (a == b) {
        printf("Both numbers are equal\n");
    }
    return 0;
}
