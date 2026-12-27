#include <stdio.h>
#include <string.h>
#include "ledger.h"
#include "report.h"

void print_summary(const char *label, int balance) {
    printf("SUM %s count=%d bal=%d\n", label, g_tx_count, balance);
}

int main(void) {
    char name[LINE_CAP];
    char line[LINE_CAP];
    int balance = 0;

    if (fgets(name, sizeof(name), stdin) == NULL) {
        printf("ERR empty name\n");
        return 0;
    }
    /* TODO: ตัด '\n' และตรวจชื่อว่าง */
    while (fgets(line, sizeof(line), stdin) != NULL) {
        strip_newline(line);
        if (strcmp(line, "END") == 0) {
            break;
        }
        int amount = 0;
        if (parse_tx_amount(line, &amount) != 0) {
            printf("ERR invalid\n");
            continue;
        }
        int next = 0;
        if (safe_add_balance(balance, amount, &next) != 0) {
            printf("ERR overflow\n");
            continue;
        }
        balance = next;
        g_tx_count++;
        printf("OK %d\n", balance);
    }

    print_summary(name, balance);
    return 0;
}
