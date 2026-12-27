#include <stdio.h>

int safe_avg(const int *arr, int n, int *out) {
    if (arr == NULL || out == NULL) {
        return -1;
    }
    if (n <= 0) {
        return -2;
    }
    int sum = 0;
    for (int i = 0; i < n; i++) {
        sum += arr[i];
    }
    *out = sum / n;
    return 0;
}

int main(void) {
    int data[3] = {10, 20, 30};
    int n = 0;
    if (scanf("%d", &n) != 1) {
        return 0;
    }
    int avg = 0;
    if (n < 0) {
        printf("rc=%d\n", safe_avg(NULL, 3, &avg));
        return 0;
    }
    if (n > 3) {
        n = 3;
    }
    int rc = safe_avg(data, n, &avg);
    if (rc == 0) {
        printf("avg=%d\n", avg);
    } else {
        printf("rc=%d\n", rc);
    }
    return 0;
}
