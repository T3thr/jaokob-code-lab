/*
 * Stage 2 · ตู้ ATM ธุรกรรมเดียว: สิทธิ์แบบบิตแฟล็ก + switch-case · เฉลย
 * Track university-c · executionProfile standard-c
 *
 * อินพุตจาก stdin:
 *   บรรทัด 1: flags สิทธิ์ผู้ใช้ 4 บิต (0-15)
 *   บรรทัด 2: เมนู 1 ฝาก, 2 ถอน, 3 โอน, 4 ดูยอด
 *   บรรทัด 3: จำนวนเงินเป็นบาทเต็ม (อ่านเฉพาะเมนู 1-3)
 */
#include <stdio.h>

#define PERM_DEPOSIT (1 << 0)  /* 0001 = 1  ฝากได้ */
#define PERM_WITHDRAW (1 << 1) /* 0010 = 2  ถอนได้ */
#define PERM_TRANSFER (1 << 2) /* 0100 = 4  โอนได้ */
#define FLAG_LOCKED (1 << 3)   /* 1000 = 8  บัญชีล็อกอยู่ */
#define MAX_AMOUNT 20000
#define START_BALANCE 5000

int main(void) {
    int flags = 0;   /* ทุกกล่องที่ scanf จะเขียนต้องมีค่าเริ่มต้น */
    int choice = 0;
    int amount = 0;
    int balance = START_BALANCE;

    /* scanf คืนจำนวนช่องที่อ่านสำเร็จ: ไม่ใช่ 1 แปลว่าอินพุตหมดหรือไม่ใช่ตัวเลข ห้ามใช้ค่านั้นต่อ */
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
    if (choice >= 1 && choice <= 3) { /* && ต้องจริงทั้งสองฝั่ง: อยู่ในช่วง 1 ถึง 3 */
        printf("Amount: ");
        if (scanf("%d", &amount) != 1) {
            printf("\nInput error: amount must be a whole number\n");
            return 1;
        }
    }
    printf("\n");

    /* ตรวจช่วงอินพุตก่อนเสมอ (Defensive Coding) */
    if (flags < 0 || flags > 15) {
        printf("Invalid flags: %d\n", flags);
    } else if (choice >= 1 && choice <= 3 && (amount <= 0 || amount > MAX_AMOUNT)) {
        printf("Amount must be 1-%d\n", MAX_AMOUNT);
    } else {
        int effective = flags;
        if (flags & FLAG_LOCKED) { /* & แบบบิต: เหลือค่าไม่เป็นศูนย์เมื่อบิต 3 เปิดอยู่ */
            effective = flags & ~(PERM_WITHDRAW | PERM_TRANSFER); /* ~ กลับบิตเพื่อล้างสิทธิ์ถอนและโอน */
        }
        printf("Effective flags: 0x%X\n", effective);

        switch (choice) {
            case 1:
                if (!(effective & PERM_DEPOSIT)) { /* ! กลับค่าความจริง: 0 เป็น 1, ไม่ใช่ 0 เป็น 0 */
                    printf("Denied: no deposit permission\n");
                } else {
                    balance = balance + amount;
                    printf("Deposited %d. Balance: %d\n", amount, balance);
                }
                break;
            case 2:
                if (!(effective & PERM_WITHDRAW)) {
                    printf("Denied: no withdraw permission\n");
                } else if (amount % 100 != 0) {
                    printf("Withdraw must be a multiple of 100\n");
                } else if (amount > balance) {
                    printf("Insufficient funds\n");
                } else {
                    balance = balance - amount;
                    printf("Withdrew %d. Balance: %d\n", amount, balance);
                }
                break;
            case 3: { /* ประกาศตัวแปรหลัง case ต้องครอบด้วยวงเล็บปีกกา */
                int fee = amount / 100; /* ค่าธรรมเนียม 1%: int / int ตัดเศษทิ้งเสมอ */
                if (!(effective & PERM_TRANSFER)) {
                    printf("Denied: no transfer permission\n");
                } else if (amount + fee > balance) {
                    printf("Insufficient funds\n");
                } else {
                    balance = balance - amount - fee;
                    printf("Transferred %d (fee %d). Balance: %d\n", amount, fee, balance);
                }
                break;
            }
            case 4:
                printf("Balance: %d\n", balance);
                break;
            default:
                printf("Invalid menu: %d\n", choice);
        }
    }
    return 0;
}
