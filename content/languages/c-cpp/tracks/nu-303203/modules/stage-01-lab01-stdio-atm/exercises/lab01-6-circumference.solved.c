#include "stdio.h"
#include "conio.h"
#define TWOPI (3.1415926 * 2.0)

main()
{
    float radius, circumf;
    printf("Enter radius: ");
    scanf("%f",&radius);
    circumf = TWOPI * radius;
    printf("Circumference: %.2f\n",circumf);
    getch();
}
