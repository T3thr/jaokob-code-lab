/*
 * Stage 2 · ตู้ ATM ธุรกรรมเดียว · โค้ดตั้งต้น
 * สิทธิ์แบบบิตแฟล็ก + switch-case
 * Track university-c · executionProfile standard-c
 *
 * ส่วนรับอินพุต, เมนู 4 และ default ให้มาแล้ว
 * ใน switch มีกับดัก fall-through ซ่อนอยู่ 1 จุด
 * ลองหาว่า case ไหนไหลเลยไปถึง case ถัดไป
 */
#include <stdio.h>

#define PERM_DEPOSIT (1 << 0)  /* 0001 */
#define PERM_WITHDRAW (1 << 1) /* 0010 */
#define PERM_TRANSFER (1 << 2) /* 0100 */
#define FLAG_LOCKED (1 << 3)   /* 1000 */
#define MAX_AMOUNT 20000
#define START_BALANCE 5000

int main(void) {
    int flags = 0;
    int choice = 0;
    int amount = 0;
    int balance = START_BALANCE;

    /* ส่วนรับอินพุต (ให้มาแล้ว): ทุก scanf ต้องคืน 1 ก่อนใช้ค่า */
    printf("Flags (0-15): ");
    if (scanf("%d", &flags) != 1) {
        printf("\nInput error: flags must be a whole number\n");
        return 1;
    }
    printf("Menu (1 Deposit, 2 Withdraw, 3 Transfer, 4 Balance): ");
    if (scanf("%d", &choice) != 1) {
        printf("\nInput error: menu must be a whole number\n");
        return 1;
    }
    if (choice >= 1 && choice <= 3) {
        printf("Amount: ");
        if (scanf("%d", &amount) != 1) {
            printf("\nInput error: amount must be a whole number\n");
            return 1;
        }
    }
    printf("\n");

    /* TODO 1: ถ้า flags อยู่นอกช่วง 0-15 ให้พิมพ์
       "Invalid flags: <flags>" แล้วจบ */
    /* TODO 2: ถ้าเป็นเมนู 1-3 แต่ amount อยู่นอกช่วง
       1-MAX_AMOUNT ให้พิมพ์
       "Amount must be 1-20000" แล้วจบ */
    /* TODO 3: ถ้าบิต FLAG_LOCKED เปิดอยู่ ให้ปิดบิต
       PERM_WITHDRAW และ PERM_TRANSFER ใน effective
       แล้วพิมพ์ "Effective flags: 0x<ฐานสิบหก>"
       (พิมพ์ทุกครั้ง ไม่ว่าจะล็อกหรือไม่) */
    int effective = flags;

    switch (choice) {
        case 1:
            if (!(effective & PERM_DEPOSIT)) {
                printf("Denied: no deposit permission\n");
            } else {
                balance = balance + amount;
                printf("Deposited %d. Balance: %d\n", amount, balance);
            }
        case 2:
            /* TODO 4: ตรวจตามลำดับ
               สิทธิ์ถอน → ทวีคูณของ 100 → ยอดพอ
               ผ่านครบแล้วจึงถอน */
            break;
        case 3:
            /* TODO 5: ค่าธรรมเนียม fee = amount / 100
               ตรวจสิทธิ์โอน และยอดต้องพอทั้ง
               amount กับ fee ก่อนโอน */
            break;
        case 4:
            printf("Balance: %d\n", balance);
            break;
        default:
            printf("Invalid menu: %d\n", choice);
    }
    return 0;
}
