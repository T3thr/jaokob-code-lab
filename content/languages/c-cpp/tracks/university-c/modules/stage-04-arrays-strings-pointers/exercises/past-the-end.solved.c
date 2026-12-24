#include <stdio.h>

#define QUEUES 5

int main(void) {
    int wait[QUEUES] = {18, 4, 9, 12, 7};
    int longest = 0;

    for (int i = 0; i < QUEUES; i++) {
        if (wait[i] > longest) {
            longest = wait[i];
        }
    }
    printf("Longest wait: %d min\n", longest);
    return 0;
}
