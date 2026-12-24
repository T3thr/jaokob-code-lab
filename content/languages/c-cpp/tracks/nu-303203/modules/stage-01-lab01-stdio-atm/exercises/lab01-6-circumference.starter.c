/*
 * การทดลองที่ 1-6: เส้นรอบวง = 2 x pi x รัศมี
 * คนเขียนอยากให้ TWOPI เป็น pi บวก pi แต่ลืมอะไรไปบางอย่าง
 * รัศมี 5 ควรได้ 31.42 แต่ตอนนี้ได้ 18.85
 */
#include "stdio.h"
#include "conio.h"
#define TWOPI 3.1415926 + 3.1415926

main()
{
    float radius, circumf;
    printf("Enter radius: ");
    scanf("%f",&radius);
    circumf = TWOPI * radius;
    printf("Circumference: %.2f\n",circumf);
    getch();
}
