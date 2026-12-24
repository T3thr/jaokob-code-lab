#include "stdio.h"
#include "conio.h"
int x;
main()
{
    for(x=32;x<=126;x++)
    {
        printf("%c    ",x);
        if ((x - 31) % 10 == 0)
        printf("\n");
    }
    getch();
}
