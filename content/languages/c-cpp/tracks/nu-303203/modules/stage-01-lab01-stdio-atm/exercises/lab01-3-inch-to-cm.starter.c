/*
 * การทดลองที่ 1-3: แปลงนิ้วเป็นเซนติเมตร
 * 1 นิ้ว = 2.54 เซนติเมตร ป้อน 10 ต้องได้ 25.40
 */
#include "stdio.h"
#include "conio.h"

main ()
{
    float inch;
    float cm;

    printf ("Enter the distance in inches: ");
    scanf ("%f", &inch);

    cm = 0;    /* TODO: คำนวณจาก inch */

    printf ("The distance = %.2f centimeters", cm);
    getch ();
    return 0;
}
