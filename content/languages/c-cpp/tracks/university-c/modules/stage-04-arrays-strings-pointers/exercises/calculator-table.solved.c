#include <stdio.h>

#define BUTTONS 4

struct Operation {
    const char *name;
    float (*run)(int, int);
};

float add(int a, int b) { return (float)a + b; }
float sub(int a, int b) { return (float)a - b; }
float mul(int a, int b) { return (float)a * b; }
float dvd(int a, int b) { return (float)a / b; }

int main(void) {
    struct Operation menu[BUTTONS] = {
        {"ADD", add}, {"SUBTRACT", sub},
        {"MULTIPLY", mul}, {"DIVIDE", dvd}};
    int option = 0, a = 0, b = 0;

    if (scanf("%d %d %d", &option, &a, &b) != 3) {
        printf("Input error\n");
        return 1;
    }
    if (option < 1 || option > BUTTONS) {
        printf("Option not available\n");
        return 1;
    }
    if (option == 4 && b == 0) {
        printf("Error: divide by zero\n");
        return 1;
    }
    printf("%s: %.2f\n", menu[option - 1].name,
           menu[option - 1].run(a, b));
    return 0;
}
