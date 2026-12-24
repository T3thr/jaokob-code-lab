#include <stdio.h>

int main(void) {
    float width = 0, length = 0, height = 0;

    printf("Enter width: ");
    scanf("%f", &width);
    printf("Enter length: ");
    scanf("%f", &length);
    printf("Enter height: ");
    scanf("%f", &height);

    float volume = width * length * height;
    printf("The volume is %6.2f\n", volume);
    return 0;
}
