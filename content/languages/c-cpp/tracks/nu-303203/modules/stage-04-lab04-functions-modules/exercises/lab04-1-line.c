#include "stdio.h"
#include "conio.h"
void line()
{
    int j;
    for(j=1;j<=13;j++)
        printf(" \x2d");
    printf("\n");
}
main()
{
    printf("\n");
    line();
    printf("\x7c  I  LOVE  COMPUTER ...  \x7c\n");
    line();
    getch();
    return 0;
}
