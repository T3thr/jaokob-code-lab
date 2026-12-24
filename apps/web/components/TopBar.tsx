import { BookOpenIcon, LayersIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND_CONFIG } from "@/lib/brand";
import { DueCardsBadge } from "./DueCardsBadge";
import { ThemeToggle } from "./ThemeToggle";

const LINKS = [
  { href: "/cards", label: "การ์ดสะสม", Icon: LayersIcon },
  { href: "/docs", label: "เอกสาร", Icon: BookOpenIcon },
];

/**
 * 56 px app bar: wordmark, the two destinations, the theme switch. `start` holds a page's menu
 * button. Below 640 px the destinations are 44 px icon links whose names stay as link text.
 */
export function TopBar({ start, current }: { start?: ReactNode; current?: string }) {
  return (
    <header className="flex h-14 items-center gap-2 border-b border-hairline bg-surface px-4 md:px-6">
      {start}
      <Link
        href="/"
        className="mr-auto inline-flex min-h-11 min-w-0 items-center rounded-[8px] px-2 text-base font-medium whitespace-nowrap text-ink-primary focus-visible:outline-2 focus-visible:outline-accent"
      >
        {BRAND_CONFIG.name}
      </Link>
      <nav aria-label="ปลายทางหลัก" className="flex shrink-0 items-center gap-1">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current === link.href ? "page" : undefined}
            className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-[8px] text-sm font-medium whitespace-nowrap text-ink-secondary transition-colors duration-150 hover:bg-raised hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent aria-[current=page]:text-ink-primary sm:px-3 md:min-h-9"
          >
            <link.Icon size={18} strokeWidth={1.5} aria-hidden className="sm:hidden" />
            <span className="sr-only sm:not-sr-only">{link.label}</span>
            {link.href === "/cards" && <DueCardsBadge />}
          </Link>
        ))}
      </nav>
      <ThemeToggle />
    </header>
  );
}
