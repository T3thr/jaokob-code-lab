#include <stdio.h>

int func_1(int a);
void func_2(void);

int main(void)
{
    int result;
    result = func_1(100);
    printf("result = %d\n", result);
    func_2();
    return 0;
}

int func_1(int a)
{
    return a + a;
}

void func_2(void)
{
    printf("func_2 was here\n");
}
