/*
 * ป้อน stressed ต้องได้   desserts (8)
 */
#include <stdio.h>
#include <string.h>

int main(void) {
    char word[32] = "";
    if (scanf("%31s", word) != 1) {
        printf("Input error\n");
        return 1;
    }

    int length = (int)strlen(word);

    /* TODO: เริ่มที่ช่องไหน และหยุดที่ช่องไหน */
    for (int i = 0; i < length; i++) {
        printf("%c", word[i]);
    }
    printf(" (%d)\n", length);
    return 0;
}
