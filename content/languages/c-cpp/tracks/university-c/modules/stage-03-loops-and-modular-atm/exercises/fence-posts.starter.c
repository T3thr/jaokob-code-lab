/*
 * ป้อน 50 ต้องได้
 *   post at 0 m
 *   ...
 *   post at 50 m
 *   6 posts
 */
#include <stdio.h>

int main(void) {
    int length = 0;
    int posts = 0;
    if (scanf("%d", &length) != 1) {
        printf("Input error\n");
        return 1;
    }

    /* TODO: ค่าสุดท้ายของ at ควรเป็นเท่าไร */
    for (int at = 0; at < length; at += 10) {
        printf("post at %d m\n", at);
        posts++;
    }
    printf("%d posts\n", posts);
    return 0;
}
