/*
 * Stage 3 · ตู้ ATM ครบวงจร: เมนู do-while + ฟังก์ชันย่อย · เฉลย
 * Track university-c · executionProfile standard-c
 *
 * อินพุตจาก stdin: เลขเมนูทีละบรรทัด (1 ฝาก, 2 ถอน, 3 ดูยอด, 4 ออก)
 * เมนู 1 และ 2 ตามด้วยจำนวนเงินอีก 1 บรรทัด
 * ถ้า stdin หมด (หรืออ่านตัวเลขไม่ได้) ตอนรอเลขเมนูหรือจำนวนเงิน โปรแกรมต้องจบเองอย่างปลอดภัย ไม่วนลูปไม่รู้จบ
 * ยอดเงินอยู่ในช่วง 0 ถึง MAX_BALANCE เสมอ จึงไม่มีการบวกครั้งไหนล้นเพดานของ int
 */
#include <stdio.h>

#define START_BALANCE 1000
#define MAX_WITHDRAW 20000
#define MAX_BALANCE 1000000 /* เพดานยอดในบัญชี: ต่ำกว่าค่าสูงสุดของ int (2,147,483,647) มาก */

/* Prototype: บอกคอมไพเลอร์ล่วงหน้าว่าฟังก์ชันชื่ออะไร รับอะไร คืนอะไร */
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
        if (scanf("%d", &choice) != 1) { /* scanf คืนจำนวนค่าที่อ่านสำเร็จ: EOF ได้ -1 */
            printf("\nNo more input\n");
            choice = 4; /* บังคับออกจากลูป ไม่ให้วนอ่านค่าเดิมซ้ำไม่รู้จบ */
        } else {
            switch (choice) {
                case 1:
                    printf("Amount: ");
                    if (scanf("%d", &amount) != 1) { /* ตรวจทุกครั้งที่อ่าน ไม่เช่นนั้นจะใช้ amount ของรอบก่อนซ้ำ */
                        printf("\nNo more input\n");
                        choice = 4;
                        break;
                    }
                    balance = deposit(balance, amount); /* ต้องรับค่าที่คืนกลับมาเก็บเอง */
                    break;
                case 2:
                    printf("Amount: ");
                    if (scanf("%d", &amount) != 1) {
                        printf("\nNo more input\n");
                        choice = 4;
                        break;
                    }
                    balance = withdraw(balance, amount);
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
        }
    } while (choice != 4); /* do-while ตรวจเงื่อนไขท้ายรอบ: เมนูจึงแสดงอย่างน้อย 1 ครั้ง */

    return 0;
}

void printMenu(void) {
    printf("\n[1] Deposit [2] Withdraw [3] Balance [4] Exit\n");
    printf("Choice: ");
}

/* balance ในฟังก์ชันนี้เป็น "สำเนา" ของค่าที่ main ส่งมา (Pass-by-Value) */
int deposit(int balance, int amount) {
    if (amount <= 0) {
        printf("Deposit must be positive\n");
        return balance;
    }
    if (amount > MAX_BALANCE - balance) { /* เทียบแบบนี้แทน balance + amount > MAX_BALANCE เพราะการลบนี้ไม่มีวันล้น */
        printf("Over the balance limit of %d\n", MAX_BALANCE);
        return balance;
    }
    balance = balance + amount; /* แก้แค่สำเนาใน Stack Frame ของ deposit */
    printf("Deposited %d\n", amount);
    return balance; /* ส่งค่าใหม่กลับ ให้ main เป็นคนเก็บ */
}

int withdraw(int balance, int amount) {
    if (amount <= 0 || amount % 100 != 0) {
        printf("Withdraw must be a positive multiple of 100\n");
        return balance;
    }
    if (amount > MAX_WITHDRAW) {
        printf("Over the limit of %d per transaction\n", MAX_WITHDRAW);
        return balance;
    }
    if (amount > balance) { /* กันยอดติดลบ */
        printf("Insufficient funds\n");
        return balance;
    }
    printf("Withdrew %d\n", amount);
    return balance - amount;
}

void checkBalance(int balance) {
    printf("Balance: %d baht\n", balance);
}
