/*
 * Stage 3 · ตู้ ATM ครบวงจร: เมนู do-while + ฟังก์ชันย่อย · โค้ดตั้งต้น
 * Track university-c · executionProfile standard-c
 *
 * โครงเมนูและฟังก์ชัน deposit ให้มาแล้ว แต่ยอดเงินไม่เคยเปลี่ยนเลย
 * เปิด Call Stack Visualizer ดูกล่อง balance ของ main กับของ deposit ว่าอยู่ที่เดียวกันไหม
 */
#include <stdio.h>

#define START_BALANCE 1000
#define MAX_WITHDRAW 20000
#define MAX_BALANCE 1000000

void printMenu(void);
int deposit(int balance, int amount);
int withdraw(int balance, int amount);
void checkBalance(int balance);

int main(void) {
    int balance = START_BALANCE;
    int choice = 0;
    int amount = 0;

    do {
        printMenu();
        scanf("%d", &choice); /* TODO 1: ถ้า scanf อ่านไม่สำเร็จ (EOF) ให้พิมพ์ "\nNo more input\n" แล้วออกจากลูป */
        switch (choice) {
            case 1:
                printf("Amount: ");
                if (scanf("%d", &amount) != 1) { /* อ่านจำนวนเงินไม่สำเร็จ: แจ้งแล้วออกจากลูป */
                    printf("\nNo more input\n");
                    choice = 4;
                    break;
                }
                deposit(balance, amount); /* กับดัก: ค่าที่ deposit คืนมาหายไปไหน? */
                break;
            case 2:
                /* TODO 2: พิมพ์ "Amount: " อ่าน amount พร้อมตรวจค่าที่ scanf คืนแบบเดียวกับ case 1
                           แล้วเรียก withdraw และเก็บผลลัพธ์ */
                break;
            case 3:
                checkBalance(balance);
                break;
            case 4:
                printf("Goodbye\n");
                break;
            default:
                printf("Invalid choice: %d\n", choice);
        }
    } while (choice != 4);

    return 0;
}

void printMenu(void) {
    printf("\n[1] Deposit [2] Withdraw [3] Balance [4] Exit\n");
    printf("Choice: ");
}

int deposit(int balance, int amount) {
    if (amount <= 0) {
        printf("Deposit must be positive\n");
        return balance;
    }
    if (amount > MAX_BALANCE - balance) { /* กันยอดเกินเพดาน โดยไม่ต้องบวกก่อน (การบวกอาจล้น int) */
        printf("Over the balance limit of %d\n", MAX_BALANCE);
        return balance;
    }
    balance = balance + amount;
    printf("Deposited %d\n", amount);
    return balance;
}

int withdraw(int balance, int amount) {
    /* TODO 3: ปฏิเสธจำนวนที่ <= 0 หรือไม่ใช่ทวีคูณของ 100 ("Withdraw must be a positive multiple of 100")
       TODO 4: ปฏิเสธจำนวนที่เกิน MAX_WITHDRAW ("Over the limit of 20000 per transaction")
       TODO 5: ปฏิเสธเมื่อเงินไม่พอ ("Insufficient funds") มิฉะนั้นพิมพ์ "Withdrew <amount>" แล้วคืนยอดใหม่ */
    return balance;
}

void checkBalance(int balance) {
    printf("Balance: %d baht\n", balance);
}
