"use client";

import { analyzeCpp, type CompatMode, type RunRequest, type RunResult } from "@cp/code-runner";
import { useId, useState } from "react";
import { paint } from "@/lib/svg";

export type StationId = "source" | "preprocess" | "compiler" | "linker" | "runtime";
export type StationStatus = "ok" | "warn" | "error" | "idle";

export interface PipelineStation {
  id: StationId;
  shortLabel: string;
  labelTh: string;
  status: StationStatus;
  badge: string;
  detailTh: string;
}

export interface AnalyzePipelineInput {
  code: string;
  files?: Record<string, string>;
  mode: RunRequest["executionProfile"];
  compatMode?: CompatMode;
  result: RunResult | null;
  resultEngine?: "tracer" | "clang";
}

const PREPROCESS_ERR = new Set([
  "preprocessor",
  "unsupported-header",
  "circular-include",
  "macro-expansion",
]);
const LINK_ERR = new Set(["link", "undefined-reference", "duplicate-symbol", "missing-entry"]);
const RUNTIME_ERR = new Set([
  "division-by-zero",
  "array-bounds",
  "pointer-bounds",
  "pointer-arithmetic",
  "null-dereference",
  "dangling-pointer",
  "uninitialized",
  "use-after-free",
  "double-free",
  "invalid-free",
  "buffer-overflow",
  "buffer-size-exceeded",
  "missing-nul",
  "string-too-long",
  "stack-overflow",
  "heap-exhausted",
  "heap-size",
  "heap-too-small",
  "malloc-zero",
  "shift-count",
  "shift-overflow",
  "max-steps",
  "timeout",
  "invalid-timeout",
  "runtime-trap",
  "worker-crashed",
  "worker-start-failed",
  "worker-post-failed",
  "clang-unavailable",
  "clang-internal",
  "clang-download-stalled",
  "profile",
  "wrong-profile",
  "pin-range",
  "pin-mode",
  "pin-mode-missing",
  "pin-not-output",
  "input-only-pin",
  "spi-flash-pin",
  "not-adc-pin",
  "adc2-wifi-conflict",
  "analog-write",
  "ledc-not-attached",
  "ledc-duty",
  "ledc-config",
  "ledc-pin",
  "interrupt-handler",
  "interrupt-mode",
  "serial-not-begun",
  "wire-no-transmission",
  "lcd-not-initialized",
  "lcd-cursor",
  "map-range",
  "fgets-stream",
]);
const RUNTIME_WARN = new Set([
  "stdout-truncated",
  "memory-leak",
  "signed-overflow",
  "floating-input",
  "floating-adc",
  "adc2-wifi-conflict",
  "mqtt-plaintext-1883",
  "tls-insecure",
  "espnow-payload-too-large",
  "thingspeak-rate-limit",
  "blynk-flood-rate-limit",
  "printf-clamped",
  "printf-null",
  "print-base",
  "print-clamped",
  "print-void",
  "scanf-unsupported",
  "removed-api",
]);

function stripComments(source: string): string {
  return source.replace(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    (match) => (match[0] === "/" ? "" : match),
  );
}

const FN_FALLBACK_RE =
  /^\s*(?:(?:static|inline|extern|const|unsigned|signed|struct\s+\w+|union\s+\w+|enum\s+\w+|void|int|char|short|long|float|double|bool|uint\d+_t|int\d+_t|size_t)\s+)+(?:\*\s*)*([A-Za-z_]\w*)\s*\([^;{}]*\)\s*\{/gm;

function extractFunctionNames(
  code: string,
  files: Record<string, string> | undefined,
  mode: RunRequest["executionProfile"],
  compatMode: CompatMode,
): string[] {
  const names = new Set<string>();
  const analyzed = analyzeCpp(code, mode, compatMode, files);
  if (analyzed) {
    for (const fn of analyzed.cfg.functions) names.add(fn.name);
  } else {
    for (const m of stripComments(code).matchAll(FN_FALLBACK_RE)) {
      if (m[1]) names.add(m[1]);
    }
  }
  for (const [name, content] of Object.entries(files ?? {})) {
    if (!name.endsWith(".c")) continue;
    const unit = analyzeCpp(content, mode, compatMode, files);
    if (unit) {
      for (const fn of unit.cfg.functions) names.add(fn.name);
    } else {
      for (const m of stripComments(content).matchAll(FN_FALLBACK_RE)) {
        if (m[1]) names.add(m[1]);
      }
    }
  }
  return [...names];
}

/** Computes the 5 live stations of the build pipeline from editor code, files, and RunResult. */
export function analyzeBuildPipeline({
  code,
  files,
  mode,
  compatMode = "strict",
  result,
  resultEngine = "tracer",
}: AnalyzePipelineInput): PipelineStation[] {
  const mainName = mode === "arduino-esp32" ? "sketch.ino" : "main.c";
  const companionNames = Object.keys(files ?? {}).sort();
  const companionC = companionNames.filter((n) => n.endsWith(".c"));
  const allSources = [code, ...Object.values(files ?? {})];
  const combinedClean = allSources.map(stripComments).join("\n");
  const lineCount = code.split("\n").length;

  const includes = [...combinedClean.matchAll(/^\s*#\s*include\s*([<"])([^>"]+)[>"]/gm)].map(
    (m) => m[2] ?? "",
  );
  const defines = [...combinedClean.matchAll(/^\s*#\s*define\s+([A-Za-z_]\w*)/gm)].map(
    (m) => m[1] ?? "",
  );
  const fnDefs = extractFunctionNames(code, files, mode, compatMode);

  const diags = result?.diagnostics.filter((d) => d.code !== "cancelled") ?? [];
  const preErrs = diags.filter((d) => d.severity === "error" && PREPROCESS_ERR.has(d.code));
  const preWarns = diags.filter(
    (d) =>
      d.severity === "warning" &&
      (d.code.startsWith("nu-compat-conio") ||
        d.code.startsWith("nu-compat-quoted-header") ||
        d.code.startsWith("nu-compat-esp8266") ||
        d.code.startsWith("nu-compat-blynk") ||
        d.code === "macro-redefined"),
  );
  const linkErrs = diags.filter((d) => d.severity === "error" && LINK_ERR.has(d.code));
  const runErrs = diags.filter((d) => d.severity === "error" && RUNTIME_ERR.has(d.code));
  const runWarns = diags.filter((d) => d.severity === "warning" && RUNTIME_WARN.has(d.code));
  const compileErrs = diags.filter(
    (d) =>
      d.severity === "error" &&
      !PREPROCESS_ERR.has(d.code) &&
      !LINK_ERR.has(d.code) &&
      !RUNTIME_ERR.has(d.code),
  );
  const compileWarns = diags.filter(
    (d) =>
      d.severity === "warning" &&
      !preWarns.includes(d) &&
      !runWarns.includes(d),
  );

  const preStatus: StationStatus =
    preErrs.length > 0 ? "error" : preWarns.length > 0 ? "warn" : result ? "ok" : "idle";
  const compStatus: StationStatus =
    compileErrs.length > 0 ? "error" : compileWarns.length > 0 ? "warn" : result && preErrs.length === 0 ? "ok" : "idle";
  const linkStatus: StationStatus =
    linkErrs.length > 0
      ? "error"
      : result && preErrs.length === 0 && compileErrs.length === 0
        ? "ok"
        : "idle";
  const runStatus: StationStatus = !result
    ? "idle"
    : runErrs.length > 0
      ? "error"
      : preErrs.length > 0 || compileErrs.length > 0 || linkErrs.length > 0
        ? "idle"
        : runWarns.length > 0
          ? "warn"
          : "ok";

  const stdoutBytes = result ? new TextEncoder().encode(result.stdout).length : 0;

  return [
    {
      id: "source",
      shortLabel: "1. Source",
      labelTh: "โค้ดต้นฉบับ (.c/.h)",
      status: code.trim() ? "ok" : "idle",
      badge: `${lineCount} บรรทัด`,
      detailTh: companionNames.length
        ? `${mainName} (${lineCount} บรรทัด) และไฟล์ประกอบ ${companionNames.length} ไฟล์: ${companionNames.join(", ")}`
        : `${mainName} (${lineCount} บรรทัด) ยังไม่มีไฟล์ประกอบ .c/.h แยก`,
    },
    {
      id: "preprocess",
      shortLabel: "2. Preproc",
      labelTh: "Preprocessor (#include/#define)",
      status: preStatus,
      badge: `${includes.length} inc / ${defines.length} def`,
      detailTh:
        preErrs.length > 0
          ? `พบข้อผิดพลาดขั้นตอนเตรียมโค้ด ${preErrs.length} จุด: ${preErrs[0]?.message}`
          : `พบ #include ${includes.length} รายการ${includes.length ? ` (${includes.slice(0, 3).join(", ")})` : ""} และ #define ${defines.length} ตัว`,
    },
    {
      id: "compiler",
      shortLabel: "3. Compile",
      labelTh: "Compiler / AST",
      status: compStatus,
      badge:
        compileErrs.length > 0
          ? `${compileErrs.length} error`
          : `${fnDefs.length} fn`,
      detailTh:
        compileErrs.length > 0
          ? `หยุดที่การแปลงโค้ด (${compileErrs.length} error): ${compileErrs[0]?.message}`
          : compileWarns.length > 0
            ? `สร้าง AST ผ่าน ${fnDefs.length} ฟังก์ชัน แต่มีคำเตือน ${compileWarns.length} รายการ`
            : `ตรวจโครงสร้างไวยากรณ์ผ่าน พบฟังก์ชัน ${fnDefs.length} ตัว${fnDefs.length ? ` (${fnDefs.slice(0, 4).join(", ")})` : ""}`,
    },
    {
      id: "linker",
      shortLabel: "4. Link",
      labelTh: "Linker / Symbols",
      status: linkStatus,
      badge: linkErrs.length > 0 ? `${linkErrs.length} error` : `${1 + companionC.length} unit`,
      detailTh:
        linkErrs.length > 0
          ? `เชื่อมโยงสัญลักษณ์ไม่สำเร็จ: ${linkErrs[0]?.message}`
          : companionC.length > 0
            ? `เชื่อมโยง ${mainName} ร่วมกับ ${companionC.join(", ")} สำเร็จ (${1 + companionC.length} หน่วยแปล)`
            : `รวมสัญลักษณ์จาก ${mainName} เป็นไฟล์โปรแกรมเดียว${mode === "arduino-esp32" ? " สำหรับบอร์ด ESP32 จำลอง" : ""}`,
    },
    {
      id: "runtime",
      shortLabel: "5. Run",
      labelTh: "RAM & CPU Run",
      status: runStatus,
      badge: !result
        ? "รอรัน"
        : runErrs.length > 0
          ? "หยุดผิดพลาด"
          : resultEngine === "clang"
            ? `exit ${result.exitCode ?? "?"}`
            : `${result.steps.length} ขั้น`,
      detailTh: !result
        ? "กดรันโค้ดเพื่อดูการทำงานจริงใน RAM และ CPU ของโปรแกรมนี้"
        : runErrs.length > 0
          ? `หยุดทำงานระหว่างรัน: ${runErrs[0]?.message}`
          : preErrs.length > 0 || compileErrs.length > 0 || linkErrs.length > 0
            ? "ยังไม่ได้เริ่มรันเพราะขั้นตอนก่อนหน้าพบข้อผิดพลาด"
            : resultEngine === "clang"
              ? `Clang WASM รันจบด้วย exit code ${result.exitCode ?? "-"} (stdout ${stdoutBytes} B)`
              : `ทำงานครบ ${result.steps.length} ขั้น (stdout ${stdoutBytes} B${runWarns.length ? `, คำเตือน ${runWarns.length}` : ""})`,
    },
  ];
}

const STROKE_FOR: Record<StationStatus, string> = {
  ok: paint.pass,
  warn: paint.warn,
  error: paint.error,
  idle: paint.line,
};

export interface BuildPipelineTheaterProps {
  code: string;
  files?: Record<string, string>;
  mode: RunRequest["executionProfile"];
  compatMode?: CompatMode;
  result: RunResult | null;
  resultEngine?: "tracer" | "clang";
}

/** Compact 5-station interactive build pipeline placed directly above FlowchartView. */
export function BuildPipelineTheater({
  code,
  files,
  mode,
  compatMode = "strict",
  result,
  resultEngine = "tracer",
}: BuildPipelineTheaterProps) {
  const [picked, setPicked] = useState<{ result: RunResult | null; id: StationId } | null>(null);
  const svgTitleId = useId();
  const stations = analyzeBuildPipeline({ code, files, mode, compatMode, result, resultEngine });
  const errorStation = stations.find((s) => s.status === "error");
  const manualId = picked?.result === result ? picked.id : null;
  const defaultId: StationId = errorStation?.id ?? (result ? "runtime" : "source");
  const active = stations.find((s) => s.id === (manualId ?? defaultId)) ?? stations[0];
  const gap = 8;
  const width = (392 - gap * 4) / 5;

  return (
    <section
      data-slot="build-pipeline"
      aria-label="สายพานการสร้างและรันโปรแกรม"
      className="grid min-w-0 grid-cols-1 gap-2 rounded-[8px] border border-hairline bg-surface p-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-medium">สายพานการแปลงโค้ด (5 สถานี)</h3>
        {active && (
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {active.labelTh} · {active.badge}
          </span>
        )}
      </div>

      <svg
        viewBox="0 0 400 48"
        role="img"
        aria-labelledby={svgTitleId}
        className="w-full font-mono [font-variant-ligatures:none]"
      >
        <title id={svgTitleId}>แผนผังสายพาน 5 สถานีจากโค้ดต้นฉบับสู่การทำงานบน RAM และ CPU</title>
        {stations.map((station, idx) => {
          const left = 4 + idx * (width + gap);
          const isSelected = station.id === active?.id;
          const color = STROKE_FOR[station.status];
          return (
            <g key={station.id}>
              <rect
                x={left}
                y={6}
                width={width}
                height={36}
                rx={6}
                fill={isSelected ? paint.tint : paint.raised}
                stroke={isSelected ? paint.accent : color}
                strokeWidth={isSelected ? 2 : 1.25}
              />
              <text
                x={left + width / 2}
                y={29}
                textAnchor="middle"
                fontSize={14}
                fill={station.status === "error" ? paint.error : paint.ink}
              >
                {station.id === "preprocess"
                  ? "Pre"
                  : station.id === "compiler"
                    ? "AST"
                    : station.id === "source"
                      ? ".c"
                      : station.id === "linker"
                        ? "Link"
                        : "Run"}
              </text>
              {idx > 0 && (
                <path
                  d={`M${left - gap} 24 H${left} M${left - 4} 20 L${left} 24 L${left - 4} 28`}
                  fill="none"
                  stroke={color}
                  strokeWidth={1.5}
                />
              )}
            </g>
          );
        })}
      </svg>

      <fieldset className="flex flex-wrap gap-1" aria-label="เลือกสถานีสายพาน">
        <legend className="sr-only">เลือกสถานีสายพาน</legend>
        {stations.map((station) => {
          const isSelected = station.id === active?.id;
          return (
            <button
              key={station.id}
              type="button"
              data-station={station.id}
              data-status={station.status}
              aria-pressed={isSelected}
              onClick={() => setPicked({ result, id: station.id })}
              className={`inline-flex min-h-11 min-w-11 flex-1 items-center justify-center rounded-[6px] border px-2 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none md:min-h-9 ${
                isSelected
                  ? "border-accent bg-tint text-ink-primary"
                  : station.status === "error"
                    ? "border-danger bg-canvas text-danger"
                    : station.status === "warn"
                      ? "border-warn bg-canvas text-warn"
                      : "border-hairline bg-canvas text-ink-secondary hover:text-ink-primary"
              }`}
            >
              {station.shortLabel}
            </button>
          );
        })}
      </fieldset>

      {active && (
        <p role="status" className="text-xs leading-5 text-ink-secondary">
          <span className="font-medium text-ink-primary">{active.labelTh}:</span> {active.detailTh}
        </p>
      )}
    </section>
  );
}
