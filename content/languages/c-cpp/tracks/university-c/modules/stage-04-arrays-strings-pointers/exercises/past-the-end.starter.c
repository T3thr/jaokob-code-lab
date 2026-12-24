/*
 * ต้องการผลแบบนี้
 *   Longest wait: 18 min
 * ลองรันก่อนแก้ แล้วอ่านข้อความจากตัวแปลภาษา
 */
#include <stdio.h>

#define QUEUES 5

int main(void) {
    int wait[QUEUES] = {18, 4, 9, 12, 7};
    int longest = 0;

    /* TODO: ช่องแรกคือเลขอะไร ช่องสุดท้ายคือเลขอะไร */
    for (int i = 1; i <= QUEUES; i++) {
        if (wait[i] > longest) {
            longest = wait[i];
        }
    }
    printf("Longest wait: %d min\n", longest);
    return 0;
}
