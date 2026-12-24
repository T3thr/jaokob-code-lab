#include "stdio.h"
#include "conio.h"
main()
{
    int x, x1, x2;
    char quit;
    for(;;)
    {
        printf("Please enter the first number:");
        scanf("%d",&x1);
        printf("Please enter the second number:");
        scanf("%d",&x2);
        x = x1 + x2;
        printf("The answer is: %d \n", x);
        printf("Do you want to continue? (Y/N):");
        quit = getch();
        printf("%c\n", quit);
        if((quit == 'n')||(quit == 'N'))
        break;
        printf("\n");
    }
}
