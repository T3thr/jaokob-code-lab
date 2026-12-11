"use client";

import { useTheme } from "fumadocs-ui/provider/base";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useEffect, useState } from "react";

const OPTIONS = [
  { value: "light", label: "ธีมสว่าง (Lab Notebook Paper)", Icon: SunIcon },
  { value: "dark", label: "ธีมมืด (Oscilloscope Night Shift)", Icon: MoonIcon },
  { value: "system", label: "ธีมตามระบบ", Icon: MonitorIcon },
] as const;

const button =
  "inline-flex size-11 items-center justify-center rounded-[6px] text-ink-muted transition-colors duration-150 hover:text-ink-primary aria-pressed:bg-raised aria-pressed:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent";

/**
 * Light, dark or system: a segmented control from 640 px up, one cycling button on phones. The
 * pressed state waits for mount because the server cannot know the stored theme.
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Both labels wait for mount: the server renders "system → light" whatever is stored.
  const at = mounted ? Math.max(0, OPTIONS.findIndex((o) => o.value === theme)) : 2;
  const current = OPTIONS[at] ?? OPTIONS[2];
  const next = OPTIONS[(at + 1) % OPTIONS.length] ?? OPTIONS[0];
  return (
    <>
      <button
        type="button"
        aria-label={`${current.label} (กดเพื่อเปลี่ยนเป็น${next.label})`}
        onClick={() => setTheme(next.value)}
        className={`${button} shrink-0 sm:hidden`}
      >
        <current.Icon size={18} strokeWidth={1.5} aria-hidden />
      </button>
      <fieldset className="hidden rounded-[8px] border border-hairline p-0.5 sm:flex">
        <legend className="sr-only">ธีม</legend>
        {OPTIONS.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            aria-label={label}
            aria-pressed={mounted ? theme === value : undefined}
            onClick={() => setTheme(value)}
            className={`${button} md:size-8`}
          >
            <Icon size={16} strokeWidth={1.5} aria-hidden />
          </button>
        ))}
      </fieldset>
    </>
  );
}
