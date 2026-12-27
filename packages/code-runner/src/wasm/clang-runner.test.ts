// Tier B against the real @yowasp/clang 22 toolchain and the WASI host, plus Tier A ↔ Tier B parity.
import { describe, expect, it } from "vitest";
import type { CompatMode, RunRequest } from "../core/port.ts";
import { runCpp } from "../cpp-tracer/run.ts";
import { type CacheLike, CLANG_CACHE_NAME, cachedFetch } from "./cache-fetch.ts";
import { parseClangDiagnostics, runClangCpp, scanNuIdioms } from "./clang-runner.ts";
import { captureOutput } from "./wasi-runner.ts";

const c = (sourceCode: string, stdin = "", compatMode?: CompatMode): RunRequest => ({
  executionProfile: "standard-c",
  sourceCode,
  stdin,
  ...(compatMode ? { compatMode } : {}),
});
const codes = (r: { diagnostics: { severity: string; code: string; line: number }[] }) =>
  r.diagnostics.map((d) => `${d.severity} ${d.code} ${d.line}`);

describe("runClangCpp (real clang → wasm32-wasi → WASI host)", () => {
  it("compiles and runs a program with stdin, reporting status 0", async () => {
    const r = await runClangCpp(
      c(
        '#include <stdio.h>\nint main(void) {\n  int a, b;\n  scanf("%d %d", &a, &b);\n  printf("%d %zu\\n", a + b, sizeof(long));\n  return 0;\n}\n',
        "20 22",
      ),
    );
    expect(r.diagnostics).toEqual([]);
    // wasm32-wasi is ILP32 like the ESP32 and the Tier A object model: long is 4 bytes.
    expect(r.stdout).toBe("42 4\n");
    expect(r.exitCode).toBe(0);
    expect(r.steps).toEqual([]);
  }, 60_000);

  it("catches exit(100) as the exit code with output kept", async () => {
    const r = await runClangCpp(
      c(
        '#include <stdio.h>\n#include <stdlib.h>\nint main(void) {\n  printf("bye\\n");\n  exit(100);\n}\n',
      ),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("bye\n");
    expect(r.exitCode).toBe(100);
  }, 60_000);

  it("turns clang errors into located diagnostics and does not run", async () => {
    const r = await runClangCpp(c("int main(void) {\n  int x = ;\n  return y;\n}\n"));
    expect(codes(r)).toEqual(["error clang 2", "error clang 3"]);
    expect(r.diagnostics[1]?.message).toBe("use of undeclared identifier 'y'");
    expect(r.exitCode).toBeUndefined();
  }, 60_000);

  it("reports link errors and runtime traps", async () => {
    const link = await runClangCpp(c("int f(void);\nint main(void) { return f(); }\n"));
    expect(link.diagnostics).toEqual([
      expect.objectContaining({
        code: "link",
        message: expect.stringContaining("undefined symbol: f"),
      }),
    ]);
    const trap = await runClangCpp(c("int main(void) {\n  __builtin_trap();\n}\n"));
    expect(trap.diagnostics).toEqual([
      expect.objectContaining({ code: "runtime-trap", severity: "error" }),
    ]);
  }, 60_000);

  it("rejects implicit-int main() in strict mode and conio.h without Compat Mode", async () => {
    const r = await runClangCpp(c('#include <stdio.h>\nmain()\n{\n  printf("x");\n}\n'));
    expect(codes(r)).toEqual(["error clang-implicit-int 2"]);
    const conio = await runClangCpp(c('#include "conio.h"\nint main(void) { return 0; }\n'));
    expect(codes(conio)).toEqual(["error clang 1"]);
  }, 60_000);

  it("refuses arduino-esp32 sketches: clang targets wasm32-wasi, not the ESP32", async () => {
    const r = await runClangCpp({
      executionProfile: "arduino-esp32",
      sourceCode: "void setup() {}\nvoid loop() {}\n",
    });
    expect(r.diagnostics).toEqual([
      expect.objectContaining({ code: "profile", severity: "error" }),
    ]);
  });

  it("parses fatal errors, warnings with their flag, companion files, and wasm-ld errors", () => {
    expect(
      parseClangDiagnostics(
        "main.c:1:10: fatal error: 'x.h' file not found\n    1 | #include \"x.h\"\nhelper.c:4:7: warning: unused variable 'v' [-Wunused-variable]\nwasm-ld: error: undefined symbol: f\n",
      ),
    ).toEqual([
      { severity: "error", code: "clang", message: "'x.h' file not found", line: 1, column: 10 },
      {
        severity: "warning",
        code: "clang-unused-variable",
        message: "unused variable 'v'",
        line: 4,
        column: 7,
        file: "helper.c",
      },
      { severity: "error", code: "link", message: "undefined symbol: f", line: 0, column: 0 },
    ]);
  });

  it("compiles companion .h/.c files in request.files with -I.", async () => {
    const r = await runClangCpp({
      executionProfile: "standard-c",
      sourceCode: '#include <stdio.h>\n#include "add.h"\nint main(void) { printf("%d\\n", add(20, 22)); return 0; }\n',
      files: {
        "add.h": "#pragma once\nint add(int a, int b);\n",
        "add.c": '#include "add.h"\nint add(int a, int b) { return a + b; }\n',
      },
    });
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("42\n");
    expect(r.exitCode).toBe(0);
  }, 60_000);

  it("appends -Wall -Wextra only when strictWarnings is true", async () => {
    const src = "int f(int unusedParam) {\n  int unusedVar = 1;\n  return 0;\n}\nint main(void) { return f(1); }\n";
    const relaxed = await runClangCpp(c(src));
    expect(relaxed.diagnostics).toEqual([]);
    const strict = await runClangCpp({ ...c(src), strictWarnings: true });
    expect(strict.diagnostics.map((d) => d.code)).toEqual(
      expect.arrayContaining(["clang-unused-variable", "clang-unused-parameter"]),
    );
    expect(strict.exitCode).toBe(0);
  }, 60_000);
});

const LAB04_5 = `#include "stdio.h"
#include "conio.h"
#include "stdlib.h"
float calc(int option, int num1, int num2)
{
    float result;
    switch(option)
    {
        case 4 : if (num2 == 0.0)
                 {
                     printf("\\n\\a\\aError: ");
                     printf("divide by zero\\n");
                     exit(100);
                 }
                 else
                     result = 4.0;
                 break;
        default: printf("\\aOption not available\\n");
                 exit(101);
    }
    printf("** In calc result is: %6.2f\\n", result);
    return result;
}
main ()
{
    int option, num1, num2;
    scanf("%d %d %d", &option, &num1, &num2);
    calc(option, num1, num2);
    getch();
}
`;

const PARITY: [string, RunRequest][] = [
  [
    "pointers, strings and a heap linked list",
    c(`#include <stdio.h>
#include <stdlib.h>
#include <string.h>
struct Node { int value; struct Node *next; };
void swap(int *x, int *y) { int t = *x; *x = *y; *y = t; }
int main(void) {
  int a = 1, b = 2;
  swap(&a, &b);
  char s[16];
  strcpy(s, "IoT");
  strcat(s, "-lab");
  struct Node *head = NULL;
  for (int i = 1; i <= 3; i++) {
    struct Node *n = malloc(sizeof *n);
    n->value = i * 10;
    n->next = head;
    head = n;
  }
  for (struct Node *p = head; p; p = p->next) printf("%d ", p->value);
  while (head) { struct Node *next = head->next; free(head); head = next; }
  printf("%d %d %s %zu %d\\n", a, b, s, strlen(s), strcmp("abc", "abd"));
  return 0;
}
`),
  ],
  [
    "static, enum, function pointers and math",
    c(`#include <stdio.h>
#include <math.h>
enum State { IDLE, RUN = 5, DONE };
int tick(void) { static int n; return ++n; }
int twice(int v) { return 2 * v; }
int main(void) {
  int (*f)(int) = twice;
  tick();
  printf("%d %d %d %.3f %.1f\\n", tick(), DONE, f(21), sqrt(2.0), pow(2, 10));
  return 7;
}
`),
  ],
  ["NU Lab04-5 divide by zero in Compat Mode", c(LAB04_5, "4 9 0", "nu-303203")],
  ["NU Lab04-5 unknown option in Compat Mode", c(LAB04_5, "9 1 2", "nu-303203")],
];

describe("Tier A ↔ Tier B parity", () => {
  it.each(PARITY)(
    "%s: same stdout, exit code and NU warnings",
    async (_, request) => {
      const tierA = runCpp(request);
      const tierB = await runClangCpp(request);
      expect(codes(tierA).filter((code) => !code.includes("nu-compat"))).toEqual([]);
      expect(tierB.stdout).toBe(tierA.stdout);
      expect(tierB.exitCode).toBe(tierA.exitCode);
      expect(codes(tierB)).toEqual(codes(tierA));
    },
    60_000,
  );
});

describe("cachedFetch (Cache Storage for the compiler download)", () => {
  /** An in-memory stand-in for the browser's Cache Storage, which Node does not have. */
  function memoryCaches(putDelay: Promise<void> = Promise.resolve()) {
    const opened: string[] = [];
    const entries = new Map<string, Response>();
    const cache: CacheLike = {
      match: async (key) => entries.get(key)?.clone(),
      put: async (key, response) => {
        await putDelay;
        entries.set(key, new Response(await response.arrayBuffer(), response));
      },
    };
    return {
      opened,
      entries,
      storage: {
        open: async (name: string) => {
          opened.push(name);
          return cache;
        },
      },
    };
  }

  it("downloads on a miss, then serves the stored copy without the network", async () => {
    const network: string[] = [];
    const fetchFn = async (input: string | URL | Request) => {
      network.push(String(input));
      return new Response("wasm-bytes", { status: 200 });
    };
    const caches = memoryCaches();
    const cached = cachedFetch(fetchFn, caches.storage);
    const url = new URL("https://example.test/_next/static/media/llvm.core.0123.wasm");
    expect(await (await cached.fetch(url)).text()).toBe("wasm-bytes");
    await cached.flush();
    expect(await (await cached.fetch(url)).text()).toBe("wasm-bytes");
    expect(network).toEqual([url.href]);
    expect(caches.opened).toEqual([CLANG_CACHE_NAME, CLANG_CACHE_NAME]);
  });

  it("never stores failed responses, and is plain fetch without Cache Storage", async () => {
    let calls = 0;
    const failing = async () => {
      calls++;
      return new Response("", { status: 503 });
    };
    const caches = memoryCaches();
    const cached = cachedFetch(failing, caches.storage);
    await cached.fetch("https://example.test/a.tar");
    await cached.fetch("https://example.test/a.tar");
    expect(calls).toBe(2);
    expect(caches.entries.size).toBe(0);
    expect(cachedFetch(failing, undefined).fetch).toBe(failing);
  });

  it("falls back to the network when Cache Storage refuses to open (private mode, quota)", async () => {
    const cached = cachedFetch(async () => new Response("ok"), {
      open: () => Promise.reject(new Error("SecurityError")),
    });
    expect(await (await cached.fetch("https://example.test/b.wasm")).text()).toBe("ok");
  });

  it("W5-20: flush() waits for a write in flight, so terminate() after it cannot cut it off", async () => {
    let release: () => void = () => {};
    const caches = memoryCaches(new Promise((resolve) => (release = resolve)));
    const cached = cachedFetch(async () => new Response("big"), caches.storage);
    await cached.fetch("https://example.test/llvm.core.wasm");
    let flushed = false;
    const flushing = cached.flush(5_000).then(() => (flushed = true));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(flushed).toBe(false);
    release();
    await flushing;
    expect(caches.entries.has("https://example.test/llvm.core.wasm")).toBe(true);
  });

  it("W5-20: flush() gives up after maxWaitMs when a write never settles", async () => {
    const caches = memoryCaches(new Promise(() => {}));
    const cached = cachedFetch(async () => new Response("big"), caches.storage);
    await cached.fetch("https://example.test/llvm-resources.tar");
    const started = performance.now();
    await cached.flush(50);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe("DR-W5-007 Tier B fixes", () => {
  it("W5-05: output past the cap is counted, never stored as empty pieces", () => {
    const out = captureOutput(8);
    out.write(new TextEncoder().encode("12345"));
    out.write(new TextEncoder().encode("6789"));
    const kept = out.pieces;
    for (let i = 0; i < 1_000; i++) out.write(new TextEncoder().encode("more"));
    expect(out.pieces).toBe(kept);
    expect(out.truncated).toBe(true);
    expect(out.text()).toBe("12345678");
  });

  it("W5-07: Compat Mode compiles #include <conio.h> and a repeated include", async () => {
    const r = await runClangCpp(
      c(
        '#include <stdio.h>\n#include <conio.h>\n#include "conio.h"\nint main(void) {\n  printf("%c", getch());\n  return 0;\n}\n',
        "k",
        "nu-303203",
      ),
    );
    expect(codes(r)).toEqual(["warning nu-compat-conio 2", "warning nu-compat-conio 3"]);
    expect(r.stdout).toBe("k");
  }, 60_000);

  it("W5-08: ignores main() in comments and strings and an int on the line before main", () => {
    const { includes, implicitMains } = scanNuIdioms(
      '/* main() and #include "stdio.h" */\n// main()\nconst char *s = "main()";\nint\nmain(void)\n{\n  return 0;\n}\n',
    );
    expect(includes).toEqual([]);
    expect(implicitMains).toEqual([]);
    const lab = scanNuIdioms(
      '#include "stdio.h"\n  #include <conio.h>\nvoid f(void) {}\nmain ()\n{\n  main();\n}\n',
    );
    expect(lab.includes.map((i) => [i.header, i.quoted, i.line, i.column])).toEqual([
      ["stdio.h", true, 1, 1],
      ["conio.h", false, 2, 3],
    ]);
    expect(lab.implicitMains.map((m) => [m.line, m.column])).toEqual([[4, 1]]);
  });

  it("W5-09: Compat Mode accepts implicit-int main only, like Tier A", async () => {
    const request = c(
      '#include "stdio.h"\nhelper() { return 3; }\nmain()\n{\n  printf("%d", helper());\n}\n',
      "",
      "nu-303203",
    );
    const tierB = await runClangCpp(request);
    expect(tierB.diagnostics.filter((d) => d.severity === "error")).toEqual([
      expect.objectContaining({ code: "clang-implicit-int", line: 2 }),
    ]);
    expect(runCpp(request).diagnostics.filter((d) => d.severity === "error")).toEqual([
      expect.objectContaining({ line: 2 }),
    ]);
  }, 60_000);

  it("W5-15: a trapped program has no exit code", async () => {
    const r = await runClangCpp(c("int main(void) {\n  __builtin_trap();\n}\n"));
    expect(r.diagnostics).toEqual([expect.objectContaining({ code: "runtime-trap" })]);
    expect(r.exitCode).toBeUndefined();
  }, 60_000);

  it("W5-15: fd_write with an iovec or buffer outside memory returns EFAULT instead of clipping or trapping", async () => {
    const r = await runClangCpp(
      c(`#include <stdio.h>
#include <wasi/api.h>
int main(void) {
  __wasi_size_t n = 7;
  __wasi_ciovec_t bad = { (const uint8_t *)0x7ffffff0, 16 };
  int outside = __wasi_fd_write(1, &bad, 1, &n);
  int table = __wasi_fd_write(1, (const __wasi_ciovec_t *)0x7ffffff0, 1, &n);
  printf("%d %d %lu\\n", outside, table, n);
  return 0;
}
`),
    );
    expect(r.diagnostics).toEqual([]);
    expect(r.stdout).toBe("21 21 7\n");
  }, 60_000);
});
