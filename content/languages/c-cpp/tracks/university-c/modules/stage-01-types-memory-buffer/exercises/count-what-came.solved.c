#include <stdio.h>

int main(void) {
    float t1 = 0, t2 = 0, t3 = 0, t4 = 0;

    int count = scanf("%f%f%f%f", &t1, &t2, &t3, &t4);

    if (count < 1) {
        printf("No numbers\n");
        return 1;
    }

    float average = (t1 + t2 + t3 + t4) / count;
    printf("Average of %d = %.2f\n", count, average);
    return 0;
}
