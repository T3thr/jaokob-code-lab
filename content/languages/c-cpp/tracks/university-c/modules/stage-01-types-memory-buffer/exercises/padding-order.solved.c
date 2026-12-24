#include <stdio.h>

struct Reading {
    int value;
    char room;
    char unit;
};

int main(void) {
    struct Reading r = {0};
    size_t fields = sizeof(r.room) + sizeof(r.value)
                  + sizeof(r.unit);

    printf("fields %zu, struct %zu\n", fields, sizeof(r));
    return 0;
}
