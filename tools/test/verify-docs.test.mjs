import { describe, expect, it } from "vitest";
import { fm, makeTree, runScript } from "./helpers.mjs";

const SCRIPT = "tools/verify/verify-docs.mjs";

const VALID = {
  "README.md": `${fm()}# Root\n\nSee [standard](./docs/standards/2026-12-04-rules.md) and [site](https://example.com).\n`,
  "docs/standards/2026-12-04-rules.md": `${fm('sources:\n  - "/Users/someone/.gemini/skills/unslop/SKILL.md"\n')}# Rules\n\nEscapes like \`\\n\` and \`\\t\` are code, not LaTeX. Use → and ≤. [Back](../../README.md#root)\n\n\`\`\`markdown\n[placeholder](path/to/missing.md)\n\`\`\`\n`,
  "docs/changelog/README.md": `${fm()}# Changelog rules\n`,
  "docs/changelog/2026-12/2026-12-04-0340-phase-0.md": `${fm()}# Record\n`,
  "docs/curriculum/README.md": `${fm()}# Curriculum\n`,
  "docs/curriculum/2026-12-04-cpp-iot-syllabus-ssot.md": `${fm()}# Syllabus\n`,
  "raw/inbox/untrusted.md": "no frontmatter and a \u0024 sign, but raw/inbox is excluded\n",
};

function verify(overrides) {
  return runScript(SCRIPT, [makeTree({ ...VALID, ...overrides })]);
}

describe("verify-docs CLI", () => {
  it("passes a tree that follows all 5 rules", () => {
    const { code, out } = verify({});
    expect(out).toContain("0 errors");
    expect(code).toBe(0);
  });

  it("skips Playwright output folders, whose error-context.md has no frontmatter", () => {
    const report = "# Instructions\n\n- Following Playwright test failed, costs \u0024 0.\n";
    const { code, out } = verify({
      "test-results/university-c-desktop/error-context.md": report,
      "playwright-report/data/error-context.md": report,
    });
    expect(out).toContain("0 errors");
    expect(code).toBe(0);
  });

  it("skips only apps/web/AGENTS.md, which next dev generates", () => {
    const generated = "<!-- BEGIN:nextjs-agent-rules -->\ncosts \u0024 0\n";
    const { code, out } = verify({ "apps/web/AGENTS.md": generated });
    expect(out).toContain("0 errors");
    expect(code).toBe(0);
    const others = verify({ "AGENTS.md": generated, "apps/web/NOTES.md": generated });
    expect(others.code).toBe(1);
    expect(others.out).toContain('AGENTS.md: frontmatter "timestamp"');
    expect(others.out).toContain('apps/web/NOTES.md: frontmatter "timestamp"');
  });

  it("fails when a timestamp field is missing", () => {
    const { code, out } = verify({
      "docs/standards/2026-12-04-rules.md": `---\ncreated_at: "2026-12-04T19:21:21+07:00"\nupdated_at: "2026-12-04T19:21:21+07:00"\n---\n# x\n`,
    });
    expect(code).toBe(1);
    expect(out).toContain('docs/standards/2026-12-04-rules.md: frontmatter "timestamp"');
  });

  it("fails on wrong offset, impossible dates and files without frontmatter", () => {
    const { code, out } = verify({
      "a.md": fm("", "2026-12-04T19:21:21Z"),
      "b.md": fm("", "2026-02-30T10:00:00+07:00"),
      "c.md": "# no frontmatter\n",
    });
    expect(code).toBe(1);
    for (const file of ["a.md", "b.md", "c.md"])
      expect(out).toContain(`${file}: frontmatter "timestamp"`);
    expect(out).toContain('c.md: frontmatter "updated_at"');
  });

  it("fails on changelog records outside docs/changelog/YYYY-MM/ or with a mismatched month", () => {
    const { code, out } = verify({
      "docs/changelog/entries/2026-12-04-0340-old.md": fm(),
      "docs/changelog/2026-11/2026-12-04-0340-wrong-month.md": fm(),
      "docs/changelog/2026-12/2026-12-04-2460-bad-time.md": fm(),
    });
    expect(code).toBe(1);
    expect(out).toContain(
      "docs/changelog/entries/2026-12-04-0340-old.md: changelog records must be",
    );
    expect(out).toContain("2026-11/2026-12-04-0340-wrong-month.md: changelog records must be");
    expect(out).toContain("2026-12-04-2460-bad-time.md: changelog records must be");
  });

  it("fails on undated files in dated governance folders, docs/curriculum included", () => {
    const { code, out } = verify({ "docs/curriculum/cpp-iot-syllabus.md": fm() });
    expect(code).toBe(1);
    expect(out).toContain(
      "docs/curriculum/cpp-iot-syllabus.md: files in docs/curriculum/ must start",
    );
  });

  it("fails on a U+0024 dollar sign with its line number", () => {
    const { code, out } = verify({ "a.md": `${fm()}line\ncosts \u00245\n` });
    expect(code).toBe(1);
    expect(out).toMatch(/a\.md:\d+: U\+0024 dollar sign is banned/);
  });

  it("fails on LaTeX commands", () => {
    const { code, out } = verify({
      "a.md": `${fm()}I = V \\div R and \\frac{1}{2} \\rightarrow\n`,
    });
    expect(code).toBe(1);
    expect(out).toContain("LaTeX command is banned");
  });

  it("fails on broken, absolute, file:// and repo-escaping links", () => {
    const { code, out } = verify({
      "a.md": `${fm()}[gone](./missing.md) [abs](/Users/x/doc.md) [file](file:///Users/x/doc.md) [out](../outside.md)\n`,
    });
    expect(code).toBe(1);
    expect(out).toContain("broken relative link: ./missing.md");
    expect(out).toContain("absolute path link, use a relative path: /Users/x/doc.md");
    expect(out).toContain("absolute file:// link: file:///Users/x/doc.md");
    expect(out).toContain("relative link escapes the repository: ../outside.md");
  });

  it("fails on impossible dates in changelog and dated filenames", () => {
    const { code, out } = verify({
      "docs/changelog/2026-12/2026-12-99-0340-bad-day.md": fm(),
      "docs/adr/2026-02-30-ADR-007-bad-day.md": fm(),
    });
    expect(code).toBe(1);
    expect(out).toContain("2026-12-99-0340-bad-day.md: changelog records must be");
    expect(out).toContain("docs/adr/2026-02-30-ADR-007-bad-day.md: files in docs/adr/ must start");
  });

  it("fails when updated_at is earlier than created_at", () => {
    const ts = (t) => `"2026-12-0${t}T10:00:00+07:00"`;
    const { code, out } = verify({
      "a.md": `---\ntimestamp: ${ts(4)}\ncreated_at: ${ts(5)}\nupdated_at: ${ts(4)}\n---\n`,
    });
    expect(code).toBe(1);
    expect(out).toContain("a.md: frontmatter updated_at must not be earlier than created_at");
  });

  it("checks reference-style link definitions and \\tfrac", () => {
    const { code, out } = verify({
      "a.md": `${fm()}[gone]: ./missing.md\n[home]: ./README.md "Home"\n[^1]: a footnote, not a link\n\\tfrac{1}{2}\n`,
    });
    expect(code).toBe(1);
    expect(out).toContain("a.md:8: broken relative link: ./missing.md");
    expect(out).toContain("a.md:11: LaTeX command is banned");
    expect(out.match(/a\.md:\d+:/g)).toHaveLength(2);
  });

  it("allows missing private .gitignore docs on a public clone only (DR-W1-003)", () => {
    const links = `${fm()}[rules](./AGENTS.md) [ssot](./docs/sprints/2026-12-04-phase-01-ssot.md) [board](./.agents/SESSION_BOARD.md)\n`;
    const publicClone = verify({ "links.md": links });
    expect(publicClone.out).toContain("0 errors");
    expect(publicClone.code).toBe(0);

    const devCheckout = verify({ "links.md": links, "docs/sprints/2026-12-04-other.md": fm() });
    expect(devCheckout.code).toBe(1);
    expect(devCheckout.out).toContain(
      "broken relative link: ./docs/sprints/2026-12-04-phase-01-ssot.md",
    );
    expect(devCheckout.out).not.toContain("./AGENTS.md");
  });
});
