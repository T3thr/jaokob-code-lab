#include "stdio.h"
#include "conio.h"

int x,y;
int add(int a,int b);
main()
{
    printf("Input Number 1  : ");
    scanf("%d",&x);
    printf("Input Number 2  : ");
    scanf("%d",&y);
    printf(" %d + %d  =  %d\n",x,y,add(x,y));
    getch();
    return 0;
}
int add(int a, int b)
{
    int c;
    c = a + b;
    return c;
}
