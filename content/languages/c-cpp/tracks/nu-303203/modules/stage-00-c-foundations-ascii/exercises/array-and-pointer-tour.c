#include <stdio.h>

int main(void) {
    /* ตัวอย่างหน้า 6: เลขที่ขึ้นต้นด้วย 0x คือฐานสิบหก */
    unsigned char b[] = {0x0, 0x5, 0xa, 0xf};
    printf("b: %d %d %d %d\n", b[0], b[1], b[2], b[3]);

    /* ตัวอย่างหน้า 7: pt เก็บที่อยู่ของช่องแรก */
    int arr[6] = {0xa, 0xb, 0xc, 0xd, 0xe, 0xf};
    int *pt = &arr[0];
    int x = *pt;
    int xx = *(pt + 1);
    printf("x = %d, xx = %d\n", x, xx);
    return 0;
}
