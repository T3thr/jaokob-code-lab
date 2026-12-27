#include <stdio.h>

int main(void) {
    int arr[4] = {10, 20, 30, 40};
    int n = 4;
    int sum = 0;
    /* บั๊ก: i <= n อ่าน arr[4] เลยขอบอาร์เรย์ */
    for (int i = 0; i <= n; i++) {
        sum += arr[i];
    }
    printf("sum=%d\n", sum);
    return 0;
}
