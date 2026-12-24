/*
 * ป้อน 3 6 3 0 ต้องได้
 *   1:0 2:0 3:2 4:0 5:0 6:1
 * 0 แปลว่าเลิกทอย เลขนอก 1-6 ให้ข้าม
 */
#include <stdio.h>
#include <stdlib.h>

#define FACES 6

int main(void) {
    /* TODO 1: malloc ไม่ล้างกล่องให้ เปลี่ยนเป็น calloc */
    int *times = malloc(FACES * sizeof(int));
    if (times == NULL) {
        printf("Out of memory\n");
        return 1;
    }

    int face = 0;
    while (scanf("%d", &face) == 1 && face != 0) {
        /* TODO 2: หน้า 1 คือช่อง 0
           เลขนอกช่วงต้องไม่แตะกล่อง */
    }

    for (int i = 0; i < FACES; i++) {
        printf("%d:%d%s", i + 1, times[i], i < FACES - 1 ? " " : "\n");
    }
    free(times);
    return 0;
}
