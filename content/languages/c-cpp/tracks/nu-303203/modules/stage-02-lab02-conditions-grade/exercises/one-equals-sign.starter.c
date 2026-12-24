/*
 * ประตูห้องแล็บ รหัสคือ 1234
 * มีคนแจ้งว่าพิมพ์รหัสอะไรก็เข้าได้ หาให้เจอว่าผิดที่เครื่องหมายไหน
 */
#include <stdio.h>

int main(void) {
    int pin = 0;
    printf("PIN: ");
    scanf("%d", &pin);

    if (pin = 1234) {
        printf("Open\n");
    } else {
        printf("Wrong PIN\n");
    }
    return 0;
}
