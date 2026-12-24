/*
 * การทดลองที่ 4-3: หาค่าสูงสุดจากสามตัว
 * ป้อน 9 1 5 แล้วได้ 5 ทั้งที่ควรได้ 9
 * มีเงื่อนไขหนึ่งข้อเทียบผิดตัว หาให้เจอ
 */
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
    if (z > y)
        max = z;
    return max;
}
