#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int *box = malloc(3 * sizeof(int));
    if (box == NULL) {
        printf("Out of memory\n");
        return 1;
    }

    box[0] = 80;
    box[1] = 90;
    box[2] = 70;
    printf("%d %d %d\n", box[0], box[1], box[2]);

    free(box);
    box = NULL;
    printf("Returned: %s\n", box == NULL ? "yes" : "no");
    return 0;
}
