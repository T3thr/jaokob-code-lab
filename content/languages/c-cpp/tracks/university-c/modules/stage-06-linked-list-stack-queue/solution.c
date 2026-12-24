/*
 * Stage 6 · Linked List, Stack และ Queue จากโหนดชนิดเดียวกัน · เฉลย
 * โหนดทุกตัวอยู่บน Heap ส่วนหัวกองและหัวแถวเป็นตัวแปรใน main
 *
 * อินพุตจาก stdin ทีละคำสั่ง:
 *   push N   วาง N บนสุดของ Stack          pop   หยิบตัวบนสุดของ Stack
 *   enq N    ต่อ N ท้ายแถวของ Queue        deq   หยิบตัวหัวแถวของ Queue
 *   find N   เดินหา N ใน Queue และนับก้าว   show  แสดงทั้งสองโครงสร้าง
 *   quit     จบโปรแกรม (stdin หมดก็จบเหมือนกัน)
 * ก่อนจบต้อง free ครบทุกโหนด
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

struct Node {
    int value;
    struct Node *next; /* ที่อยู่ของโหนดถัดไป, NULL = สุดสาย */
};

struct Queue {
    struct Node *head; /* หยิบออกฝั่งนี้ */
    struct Node *tail; /* ต่อเข้าฝั่งนี้ */
};

struct Node *newNode(int value);
int push(struct Node **top, int value);
int pop(struct Node **top, int *out);
int enqueue(struct Queue *q, int value);
int dequeue(struct Queue *q, int *out);
int findSteps(const struct Node *node, int value, int *steps);
void printNode(int value);
void forEach(const struct Node *node, void (*visit)(int));
int freeAll(struct Node **head);

int main(void) {
    struct Node *stack = NULL;
    struct Queue queue = {NULL, NULL};
    char command[8] = "";
    int value = 0;

    while (scanf("%7s", command) == 1 && strcmp(command, "quit") != 0) {
        if (strcmp(command, "push") == 0 || strcmp(command, "enq") == 0) {
            if (scanf("%d", &value) != 1) {
                printf("%s needs a number\n", command);
                break;
            }
            int ok = command[0] == 'p' ? push(&stack, value) : enqueue(&queue, value);
            if (!ok) {
                printf("Out of memory\n");
                break;
            }
        } else if (strcmp(command, "pop") == 0) {
            if (pop(&stack, &value)) {
                printf("pop %d\n", value);
            } else {
                printf("Stack is empty\n");
            }
        } else if (strcmp(command, "deq") == 0) {
            if (dequeue(&queue, &value)) {
                printf("deq %d\n", value);
            } else {
                printf("Queue is empty\n");
            }
        } else if (strcmp(command, "find") == 0) {
            int steps = 0;
            if (scanf("%d", &value) != 1) {
                printf("find needs a number\n");
                break;
            }
            int found = findSteps(queue.head, value, &steps);
            printf("%s %d after %d steps\n", found ? "Found" : "No", value, steps);
        } else if (strcmp(command, "show") == 0) {
            printf("Stack:");
            forEach(stack, printNode);
            printf("\nQueue:");
            forEach(queue.head, printNode);
            printf("\n");
        } else {
            printf("Unknown command: %s\n", command);
        }
    }

    int freed = freeAll(&stack) + freeAll(&queue.head);
    queue.tail = NULL; /* คืนโหนดท้ายไปแล้ว ห้ามเหลือตัวชี้ห้อย */
    printf("Freed %d nodes\n", freed);
    return 0;
}

struct Node *newNode(int value) {
    struct Node *node = malloc(sizeof(struct Node));
    if (node != NULL) {
        node->value = value;
        node->next = NULL;
    }
    return node;
}

/* top เป็นที่อยู่ของตัวชี้หัวกอง จึงเปลี่ยนหัวกองของผู้เรียกได้ · O(1) */
int push(struct Node **top, int value) {
    struct Node *node = newNode(value);
    if (node == NULL) {
        return 0;
    }
    node->next = *top; /* เกี่ยวของเดิมก่อน */
    *top = node;       /* แล้วค่อยย้ายหัวกอง */
    return 1;
}

int pop(struct Node **top, int *out) {
    struct Node *node = *top;
    if (node == NULL) {
        return 0;
    }
    *out = node->value;
    *top = node->next; /* อ่าน next ให้เสร็จก่อน free */
    free(node);
    return 1;
}

/* มี tail จึงต่อท้ายได้ทันทีโดยไม่ต้องเดิน · O(1) */
int enqueue(struct Queue *q, int value) {
    struct Node *node = newNode(value);
    if (node == NULL) {
        return 0;
    }
    if (q->tail == NULL) {
        q->head = node; /* แถวว่าง: โหนดเดียวเป็นทั้งหัวและท้าย */
    } else {
        q->tail->next = node;
    }
    q->tail = node;
    return 1;
}

int dequeue(struct Queue *q, int *out) {
    if (!pop(&q->head, out)) { /* หยิบหัวแถวใช้วิธีเดียวกับ pop */
        return 0;
    }
    if (q->head == NULL) {
        q->tail = NULL; /* แถวว่างแล้ว tail ต้องไม่ชี้โหนดที่คืนไป */
    }
    return 1;
}

/* เดินทีละโหนด กรณีแย่สุดเดินครบ n โหนด · O(n) */
int findSteps(const struct Node *node, int value, int *steps) {
    while (node != NULL) {
        (*steps)++;
        if (node->value == value) {
            return 1;
        }
        node = node->next;
    }
    return 0;
}

void printNode(int value) {
    printf(" %d", value);
}

/* visit คือ callback: ฟังก์ชันนี้เดินให้ ส่วนผู้เรียกบอกว่าจะทำอะไรกับแต่ละค่า */
void forEach(const struct Node *node, void (*visit)(int)) {
    for (; node != NULL; node = node->next) {
        visit(node->value);
    }
}

int freeAll(struct Node **head) {
    int count = 0;
    int ignored = 0;
    while (pop(head, &ignored)) {
        count++;
    }
    return count;
}
