import meta from "@cp/design-tokens/tokens-meta.json";
import tokens from "@cp/design-tokens/tokens.json";
import { DocsBody, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";
import type { Metadata } from "next";
import { DiagramShowcase } from "./DiagramShowcase";

export const metadata: Metadata = { title: "Design System (Live tokens)" };

/** DESIGN_SYSTEM.md §2.4 roles at their specimen size (px / line height). */
const TYPE_SCALE = [
  { role: "Page title", className: "font-sans text-3xl leading-[1.3] font-semibold", spec: "28–36 · 1.30 · 500–600" },
  { role: "Section heading", className: "font-sans text-xl leading-7 font-medium", spec: "18–20 · 28 · 500–600" },
  { role: "Body", className: "font-sans text-base leading-7", spec: "15–16 · 28 · 400" },
  { role: "UI label", className: "font-sans text-sm leading-5 font-medium", spec: "14 · 20 · 500" },
  { role: "Code", className: "font-mono text-sm leading-[22px]", spec: "13.5–14 · 22 · 400–500" },
  { role: "Caption / IPA", className: "font-thai-looped text-sm leading-[22px]", spec: "13–14 · 22 · 400" },
  { role: "Meta / pin tag", className: "font-mono text-xs leading-4", spec: "12 · 16 · 400" },
  { role: "Stat figure", className: "font-mono text-3xl leading-8 font-medium tabular-nums", spec: "28–32 · 32 · 500" },
];
const SAMPLE = "ขา GPIO 23 จ่าย 3.3 V ผ่าน 220 Ω ได้ 5.91 mA";

type Mode = "light" | "dark";
const MODES: Mode[] = ["light", "dark"];

/** Live view of packages/design-tokens: what tools/docs/generate-tokens.mjs computed, not a copy. */
export default function DesignSystemPage() {
  const colors = tokens.color as Record<Mode, Record<string, string>>;
  const names = Object.keys(colors.light);
  const { summary, contrast, wcag } = meta;
  return (
    <DocsPage toc={[]}>
      <DocsTitle>Design System: โทเคนจริงจาก tokens.json</DocsTitle>
      <DocsBody>
        <p>
          หน้านี้อ่าน <code>packages/design-tokens/dist/tokens-meta.json</code> ตอนบิลด์ จึงตรงกับโค้ดเสมอ ตรวจ WCAG {wcag.version}{" "}
          ครบ {summary.pairs} คู่ ไม่ผ่าน {summary.failures} คู่ ค่าต่ำสุด {summary.minimumRatio}:1 (เกณฑ์ AA {wcag.aa}:1, AAA {wcag.aaa}:1)
        </p>

        <h2 id="colors">สีทั้งสองธีม</h2>
        <div className="not-prose overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-muted">
                <th className="py-2 pr-3 font-normal">Token</th>
                {MODES.map((mode) => (
                  <th key={mode} className="py-2 pr-3 font-normal">
                    {mode === "light" ? "Light · Lab Notebook Paper" : "Dark · Oscilloscope Night Shift"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {names.map((name) => (
                <tr key={name} className="border-t border-hairline">
                  <th scope="row" className="py-2 pr-3 text-left font-mono text-xs font-normal">
                    {name}
                  </th>
                  {MODES.map((mode) => (
                    <td key={mode} className="py-2 pr-3">
                      <span className="flex items-center gap-2 font-mono text-xs">
                        <span
                          aria-hidden="true"
                          className="size-6 shrink-0 rounded-[4px] border border-hairline"
                          style={{ background: colors[mode][name] }}
                        />
                        {colors[mode][name]}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 id="contrast">ความเปรียบต่าง WCAG ({contrast.length} คู่)</h2>
        <div className="not-prose overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-muted">
                <th className="py-2 pr-3 font-normal">ธีม</th>
                <th className="py-2 pr-3 font-normal">ตัวอย่าง</th>
                <th className="py-2 pr-3 font-normal">ข้อความ / พื้นหลัง</th>
                <th className="py-2 pr-3 text-right font-normal">อัตราส่วน</th>
                <th className="py-2 text-right font-normal">ขั้นต่ำ</th>
              </tr>
            </thead>
            <tbody>
              {contrast.map((pair) => {
                const palette = colors[pair.mode as Mode];
                return (
                  <tr key={`${pair.mode}-${pair.foreground}-${pair.background}`} className="border-t border-hairline">
                    <td className="py-2 pr-3 font-mono text-xs">{pair.mode}</td>
                    <td className="py-2 pr-3">
                      <span
                        className="inline-flex h-7 items-center rounded-[4px] px-2 font-mono text-xs"
                        style={{ color: palette[pair.foreground], background: palette[pair.background] }}
                      >
                        GPIO 23
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-xs">
                      {pair.foreground} / {pair.background}
                    </td>
                    <td className={`py-2 pr-3 text-right font-mono text-xs tabular-nums ${pair.pass ? "" : "text-danger"}`}>
                      {pair.ratio.toFixed(2)}:1
                    </td>
                    <td className="py-2 text-right font-mono text-xs tabular-nums text-ink-muted">{pair.minimum}:1</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <h2 id="type">ตัวอักษร</h2>
        <ul className="not-prose grid gap-4">
          {TYPE_SCALE.map((row) => (
            <li key={row.role} className="grid gap-1 border-t border-hairline pt-3">
              <span className="font-mono text-xs text-ink-muted">
                {row.role} · {row.spec}
              </span>
              <span className={row.className}>{SAMPLE}</span>
            </li>
          ))}
        </ul>
        <p className="font-mono text-xs">
          sans: {tokens.font.sans}
          <br />
          thaiLooped: {tokens.font.thaiLooped}
          <br />
          mono: {tokens.font.mono}
        </p>

        <h2 id="grid">กริด 4 px มุมโค้ง และการเคลื่อนไหว</h2>
        <ul className="not-prose grid gap-2">
          {tokens.spacingScalePx.map((px) => (
            <li key={px} className="flex items-center gap-3 font-mono text-xs tabular-nums">
              <span className="w-10 text-right">{px}</span>
              <span className="h-2 rounded-[2px] bg-accent" style={{ width: px }} />
            </li>
          ))}
        </ul>
        <div className="not-prose mt-4 flex flex-wrap gap-4">
          {Object.entries(tokens.radiusPx).map(([name, px]) => (
            <div key={name} className="grid justify-items-center gap-2 font-mono text-xs">
              <span className="size-16 border border-hairline-strong bg-raised" style={{ borderRadius: px }} />
              {name} {px}px
            </div>
          ))}
        </div>
        <p className="font-mono text-xs">
          ease {tokens.motion.ease} · press {tokens.motion.durationMs.press}ms · popover {tokens.motion.durationMs.popover}ms ·
          drawer {tokens.motion.durationMs.drawer}ms · stagger {tokens.motion.staggerMs}ms
        </p>

        <h2 id="diagrams">แผนภาพในบทเรียน</h2>
        <div className="@container">
          <DiagramShowcase />
        </div>
      </DocsBody>
    </DocsPage>
  );
}
