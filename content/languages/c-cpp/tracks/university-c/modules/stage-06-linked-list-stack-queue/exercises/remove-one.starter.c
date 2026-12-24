/*
 * สายเริ่มต้นคือ 1 2 3
 * ป้อน 2 ต้องได้   1 3
 * ป้อน 1 ต้องได้   2 3
 */
#include <stdio.h>
#include <stdlib.h>

struct Node {
    int value;
    struct Node *next;
};

int push(struct Node **top, int value) {
    struct Node *node = malloc(sizeof(struct Node));
    if (node == NULL) {
        return 0;
    }
    node->value = value;
    node->next = *top;
    *top = node;
    return 1;
}

void removeValue(struct Node **head, int value) {
    /* link คือที่อยู่ของตะขอที่กำลังดู
       เริ่มที่ตะขอหัวสาย จึงไม่ต้องแยกกรณี */
    struct Node **link = head;
    while (*link != NULL && (*link)->value != value) {
        link = &(*link)->next;
    }
    /* TODO: ถ้าเจอ ให้จำโหนดไว้ เกี่ยวข้าม แล้ว free */
}

int main(void) {
    struct Node *list = NULL;
    int target = 0;
    if (scanf("%d", &target) != 1) {
        printf("Input error\n");
        return 1;
    }
    for (int i = 3; i >= 1; i--) {
        push(&list, i);
    }

    removeValue(&list, target);

    while (list != NULL) {
        struct Node *node = list;
        printf("%d ", node->value);
        list = node->next;
        free(node);
    }
    printf("\n");
    return 0;
}
