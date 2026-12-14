// NU 303203 lab-manual idioms (FR-P2-RUN-002), worded once so Tier A and Tier B report them alike.

export const NU_COMPAT = {
  implicitMain:
    "NU 303203 Compat: 'main()' has no return type (C89 implicit int). ISO C11/C23 require it to be written: 'int main(void)'. Ending main with 'return 0;' is optional (falling off the end returns 0) but the clearer convention",
  conio:
    "NU 303203 Compat: <conio.h> and getch() exist only on Windows compilers (Turbo C, MinGW). ISO C11/C23 reads a key with getchar() from <stdio.h>; here getch() takes the next stdin byte and returns 0 at end of input",
  quotedHeader: (header: string) =>
    `NU 303203 Compat: #include "${header}" searches the project folder first. Standard headers use angle brackets: #include <${header}>`,
} as const;

export const STRICT_REJECT = {
  implicitMain:
    "'main' has no return type: ISO C99 and later (C11/C23) reject implicit int, so write 'int main(void)', or turn on NU 303203 Compat Mode for lab-manual code",
  conio:
    "'conio.h' is a Windows-only header, not ISO C: use getchar() from <stdio.h>, or turn on NU 303203 Compat Mode for lab-manual code",
  getch:
    "implicit declaration of function 'getch': getch() is not ISO C, use getchar() from <stdio.h>, or turn on NU 303203 Compat Mode for lab-manual code",
} as const;

/** Headers the NU 303203 manual writes in quotes although they ship with the compiler. */
export const STANDARD_HEADERS: readonly string[] = [
  "stdio.h",
  "stdlib.h",
  "string.h",
  "math.h",
  "stdint.h",
  "stdbool.h",
];
