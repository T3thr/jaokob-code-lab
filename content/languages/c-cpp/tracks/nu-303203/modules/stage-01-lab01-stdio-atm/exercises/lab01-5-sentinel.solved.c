#include "stdio.h"
#include "conio.h"

main ()
{
    float x1, x2, x3, x4, x5, x6, average;
    int number;
    x1 = x2 = x3 = x4 = x5 = x6 = 0;
    printf ("\n Enter up to six numbers terminated with a \x24");
    number = scanf ("%f%f%f%f%f%f", &x1, &x2, &x3, &x4, &x5, &x6);

    if (number > 0) {
        average = (x1 + x2 + x3 + x4 + x5 + x6)/number;
        printf ("\n Average of %d numbers = %f ", number, average);
    } else {
        printf ("\n No numbers entered ");
    }
    getch();
}
