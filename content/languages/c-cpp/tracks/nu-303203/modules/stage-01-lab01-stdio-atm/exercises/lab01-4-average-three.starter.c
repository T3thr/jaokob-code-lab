/*
 * การทดลองที่ 1-4: ค่าเฉลี่ยของเลขสามตัว
 * มีคนแก้โค้ดในสมุดไปหนึ่งจุด ป้อน 1 2 2 แล้วได้ 1.000000
 * ทั้งที่ควรได้ 1.666667 หาให้เจอว่าเศษหายไปตรงไหน
 */
#include "stdio.h"
#include "conio.h"

main()
{
    int a,b,c;
    float ans;
    printf("number 1 = ");
    scanf("%d",&a);
    printf("number 2 = ");
    scanf("%d",&b);
    printf("number 3 = ");
    scanf("%d",&c);
    ans = (a+b+c)/3;
    printf("Average of %d, %d, %d  =  %f\n",a,b,c,ans);
    getch();
}
