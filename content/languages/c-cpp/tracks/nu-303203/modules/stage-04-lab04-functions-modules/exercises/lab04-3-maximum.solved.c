#include "stdio.h"
#include "conio.h"
int maximum(int x, int y, int z);
main ()
{
    int a, b, c;
    printf("Enter three integers: ");
    scanf("%d%d%d", &a, &b, &c);
    printf("Maximum is: %d\n", maximum(a, b, c));
    getch();
    return 0;
}
int maximum(int x, int y, int z)
{
    int max = x;
    if (y > max)
        max = y;
    if (z > max)
        max = z;
    return max;
}
