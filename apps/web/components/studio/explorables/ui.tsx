"use client";

import { ChevronLeftIcon, ChevronRightIcon, RotateCcwIcon } from "lucide-react";
import { type ReactNode, useId } from "react";

/** SVG paints: design tokens only, so every diagram follows the light and dark themes. */
export const paint = {
  ink: "var(--color-text-primary)",
  soft: "var(--color-text-secondary)",
  muted: "var(--color-text-muted)",
  surface: "var(--color-bg-surface)",
  raised: "var(--color-bg-raised)",
  deepest: "var(--color-bg-deepest)",
  line: "var(--color-border-strong)",
  accent: "var(--color-accent-primary)",
  tint: "var(--color-accent-tint)",
  high: "var(--color-voltage-high)",
  low: "var(--color-voltage-low)",
  pass: "var(--color-semantic-pass)",
  warn: "var(--color-semantic-warn)",
  error: "var(--color-semantic-error)",
};

/** 44 px at every width: these are touch controls first. */
export const control =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[8px] border border-hairline-strong bg-raised px-3 text-sm font-medium transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.98] aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-pressed:border-accent aria-pressed:bg-tint";

/** The frame every explorable shares: title, one-line task, the widget, then what just happened. */
export function Shell({
  title,
  taskTh,
  status,
  children,
}: {
  title: string;
  taskTh: string;
  /** Announced politely, so a screen reader hears the effect of each control. */
  status: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="@container grid min-w-0 grid-cols-1 gap-4 rounded-[12px] border border-hairline bg-surface p-4"
    >
      <div className="grid gap-1">
        <h3 id={id} className="text-base font-medium">
          {title}
        </h3>
        <p className="text-sm leading-6 text-ink-secondary">{taskTh}</p>
      </div>
      {children}
      <div role="status" className="rounded-[8px] bg-raised p-3 text-sm leading-6">
        {status}
      </div>
    </section>
  );
}

/** A 400-unit-wide drawing whose 14-unit labels stay at 11 px or more on a 390 px phone. */
export function Diagram({
  title,
  height,
  children,
}: {
  title: string;
  height: number;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <svg
      viewBox={`0 0 400 ${height}`}
      role="img"
      aria-labelledby={id}
      className="w-full max-w-[560px] justify-self-center font-mono [font-variant-ligatures:none]"
    >
      <title id={id}>{title}</title>
      {children}
    </svg>
  );
}

export function Label({
  x,
  y,
  fill = paint.soft,
  anchor = "middle",
  children,
}: {
  x: number;
  y: number;
  fill?: string;
  anchor?: "start" | "middle" | "end";
  children: ReactNode;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={14} fill={fill}>
      {children}
    </text>
  );
}

/** An arrowhead is drawn, not a <marker>: marker ids would clash between widgets. */
export function Arrow({
  x1,
  x2,
  y,
  color = paint.muted,
}: {
  x1: number;
  x2: number;
  y: number;
  color?: string;
}) {
  const back = x2 > x1 ? -6 : 6;
  return (
    <path
      d={`M${x1} ${y} H${x2} M${x2 + back} ${y - 4} L${x2} ${y} L${x2 + back} ${y + 4}`}
      fill="none"
      stroke={color}
      strokeWidth={1.5}
    />
  );
}

/** A segmented single choice on native radios, so arrow keys work without extra code. */
export function Choice<T extends string | number>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-xs leading-5 text-ink-muted">{legend}</legend>
      <div className="flex flex-wrap gap-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-[8px] border border-hairline px-3 font-mono text-sm text-ink-secondary transition-colors duration-150 [font-variant-ligatures:none] hover:text-ink-primary has-[:checked]:border-accent has-[:checked]:bg-tint has-[:checked]:text-ink-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Slider({
  label,
  shown,
  value,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  /** The value with its unit, also read out by screen readers. */
  shown: string;
  value: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="grid text-sm">
      <span className="flex flex-wrap items-baseline justify-between gap-2">
        {label}
        <span className="font-mono tabular-nums">{shown}</span>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        aria-valuetext={shown}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-11 w-full accent-[var(--color-accent-primary)]"
      />
    </label>
  );
}

/** Prev, Next and Reset over a fixed list. aria-disabled keeps keyboard focus on a spent button. */
export function Stepper({
  index,
  total,
  onChange,
}: {
  index: number;
  total: number;
  onChange: (index: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-disabled={index === 0}
        onClick={() => onChange(Math.max(0, index - 1))}
        className={control}
      >
        <ChevronLeftIcon size={16} strokeWidth={1.5} aria-hidden />
        ย้อนกลับ
      </button>
      <button
        type="button"
        aria-disabled={index === total - 1}
        onClick={() => onChange(Math.min(total - 1, index + 1))}
        className={control}
      >
        ถัดไป
        <ChevronRightIcon size={16} strokeWidth={1.5} aria-hidden />
      </button>
      <button
        type="button"
        aria-disabled={index === 0}
        onClick={() => onChange(0)}
        className={control}
      >
        <RotateCcwIcon size={16} strokeWidth={1.5} aria-hidden />
        เริ่มใหม่
      </button>
      <span className="font-mono text-xs text-ink-muted tabular-nums">
        ขั้น {index + 1}/{total}
      </span>
    </div>
  );
}

export const Code = ({ children }: { children: ReactNode }) => (
  <code className="font-mono [font-variant-ligatures:none]">{children}</code>
);

export const hex = (value: number, digits = 2) =>
  value.toString(16).toUpperCase().padStart(digits, "0");
export const bin = (value: number, digits: number) => value.toString(2).padStart(digits, "0");
