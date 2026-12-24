/*
 * ต้องการผลแบบนี้
 *   People: 300
 * ลองรันก่อนแก้ แล้วคิดว่า 44 มาจากไหน
 */
#include <stdint.h>
#include <stdio.h>

int main(void) {
    /* TODO: กล่องนี้เก็บได้มากสุดเท่าไร */
    uint8_t people = 250;

    people = people + 50;
    printf("People: %d\n", people);
    return 0;
}
