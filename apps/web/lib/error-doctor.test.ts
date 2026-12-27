import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  diagnoseDiagnostic,
  ERROR_DOCTOR_CATALOG,
  scaffoldingBand,
} from "./error-doctor";

function walkTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsFiles(full));
    else if (full.endsWith(".ts") && !full.endsWith(".test.ts")) out.push(full);
  }
  return out;
}

describe("error-doctor.ts (FR-P35-DESCAF-001)", () => {
  const keys = Object.keys(ERROR_DOCTOR_CATALOG);

  it("maps at least 60 real diagnostic codes and covers 100% of @cp/code-runner emitted codes", () => {
    expect(keys.length).toBeGreaterThanOrEqual(60);
    const runnerSrc = join(process.cwd(), "../../packages/code-runner/src");
    const emitted = new Set<string>();
    const patterns = [
      /code:\s*["']([a-z0-9-]+)["']/g,
      /\b(?:warn|fail|error|diag)\(\s*["']([a-z0-9-]+)["']/g,
      /warningCode:\s*["']([a-z0-9-]+)["']/g,
      /\b(?:this\.)?addDiag\(\s*["'](?:error|warning)["']\s*,\s*["']([a-z0-9-]+)["']/g,
      /errorResult\(\s*[^,]+,\s*["']([a-z0-9-]+)["']/g,
    ];
    for (const file of walkTsFiles(runnerSrc)) {
      const txt = readFileSync(file, "utf8");
      for (const re of patterns) {
        for (const m of txt.matchAll(re)) {
          if (m[1]) emitted.add(m[1]);
        }
      }
    }
    const missing = [...emitted]
      .filter((code) => code !== "cancelled" && code !== "clang" && !(code in ERROR_DOCTOR_CATALOG))
      .sort();
    expect(missing).toEqual([]);
  });

  it("gives every mapped code complete 3-part Thai copy with zero Em Dash, zero U+0024, zero LaTeX, and zero banned !", () => {
    const latex = /\\(?:frac|dfrac|tfrac|sqrt|times|div|pm|cdot|leq?|geq?|neq?|approx|rightarrow|leftarrow|Rightarrow|Leftarrow|leftrightarrow|text|textbf|mathbf)\b/;
    for (const code of keys) {
      const entry = diagnoseDiagnostic({
        code,
        message: "sample message",
        severity: "error",
        line: 3,
      });
      expect(entry.matchedBy, code).toBe("code");
      expect(entry.whatHappenedTh.trim().length, code).toBeGreaterThan(5);
      expect(entry.whyMachineConfusedTh.trim().length, code).toBeGreaterThan(5);
      expect(entry.twoChecksTh, code).toHaveLength(2);
      expect(entry.twoChecksTh[0].trim().length, code).toBeGreaterThan(5);
      expect(entry.twoChecksTh[1].trim().length, code).toBeGreaterThan(5);
      const joined = `${entry.whatHappenedTh} ${entry.whyMachineConfusedTh} ${entry.twoChecksTh.join(" ")}`;
      expect(joined, code).not.toContain("\u2014");
      expect(joined, code).not.toContain("\u0024");
      expect(joined, code).not.toMatch(latex);
      expect(joined.replaceAll("!=", ""), code).not.toContain("!");
    }
  });

  it("refines generic clang/syntax/link messages and provides a clean fallback for unknown codes", () => {
    expect(
      diagnoseDiagnostic({ code: "clang", message: "use of undeclared identifier 'x'", severity: "error", line: 4 }),
    ).toMatchObject({ code: "clang-undeclared", matchedBy: "pattern" });
    expect(
      diagnoseDiagnostic({ code: "syntax", message: "expected ';' before '}'", severity: "error", line: 5 }),
    ).toMatchObject({ code: "syntax-semicolon", matchedBy: "pattern" });
    expect(
      diagnoseDiagnostic({ code: "link", message: "undefined symbol: helper", severity: "error", line: 0 }),
    ).toMatchObject({ code: "link-undefined-symbol", matchedBy: "pattern" });

    const fb = diagnoseDiagnostic({
      code: "totally-new-diagnostic-xyz",
      message: "something novel happened",
      severity: "warning",
      line: 9,
    });
    expect(fb.matchedBy).toBe("fallback");
    expect(fb.twoChecksTh).toHaveLength(2);
    expect(fb.twoChecksTh[0]).toContain("9");
    expect(`${fb.whatHappenedTh}${fb.whyMachineConfusedTh}${fb.twoChecksTh.join("")}`).not.toMatch(/\u2014|\$/);
  });

  it("computes the 3 progressive de-scaffolding bands accurately", () => {
    for (const s of [-1, 0, 1, 2]) {
      expect(scaffoldingBand(s, "university-c", 1)).toBe("full");
      expect(scaffoldingBand(s, "iot", 3)).toBe("full");
    }
    for (const s of [3, 4, 5]) {
      expect(scaffoldingBand(s, "university-c", 1)).toBe("guided");
      expect(scaffoldingBand(s, "iot", 3)).toBe("guided");
    }
    for (const s of [6, 7, 8]) {
      expect(scaffoldingBand(s, "university-c", 1)).toBe("production");
      expect(scaffoldingBand(s, "iot", 2)).toBe("production");
    }
    expect(scaffoldingBand(9, "nu-303203", 1)).toBe("guided");
    expect(scaffoldingBand(9, "nu-303203", 2)).toBe("guided");
    expect(scaffoldingBand(9, "nu-303203", 3)).toBe("production");
    expect(scaffoldingBand(10, "nu-303203", 3)).toBe("production");
  });
});
