#include "stdio.h"
#include "conio.h"

main ()
{
    float inch;
    float cm;

    printf ("Enter the distance in inches: ");
    scanf ("%f", &inch);

    cm = 2.54 * inch;

    printf ("The distance = %.2f centimeters", cm);
    getch ();
    return 0;
}
