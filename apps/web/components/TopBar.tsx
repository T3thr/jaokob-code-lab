import { BookOpenIcon, LayersIcon, LibraryIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND_CONFIG } from "@/lib/brand";
import { DueCardsBadge } from "./DueCardsBadge";
import { ThemeToggle } from "./ThemeToggle";

const LINKS = [
  { href: "/cards", label: "การ์ดสะสม", Icon: LayersIcon },
  { href: "/codex", label: "คลังความรู้", Icon: LibraryIcon },
  { href: "/docs", label: "เอกสาร", Icon: BookOpenIcon },
];

/**
 * 56 px app bar: wordmark, the three destinations, the theme switch. `start` holds a page's menu
 * button and `tools` its own switches. Below 768 px the destinations are 44 px icon links whose names stay
 * as link text, and below 640 px the bar gives up its gaps, so everything fits beside the wordmark at 360 px.
 */
export function TopBar({
  start,
  tools,
  current,
}: {
  start?: ReactNode;
  tools?: ReactNode;
  current?: string;
}) {
  return (
    <header className="flex h-14 items-center border-b border-hairline bg-surface px-2 sm:gap-2 sm:px-4 md:px-6">
      {start}
      <Link
        href="/"
        className="mr-auto inline-flex min-h-11 min-w-0 items-center rounded-[8px] px-2 text-sm font-medium whitespace-nowrap sm:text-base text-ink-primary focus-visible:outline-2 focus-visible:outline-accent"
      >
        {BRAND_CONFIG.name}
      </Link>
      {tools}
      <nav aria-label="ปลายทางหลัก" className="flex shrink-0 items-center sm:gap-1">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current === link.href ? "page" : undefined}
            className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-[8px] text-sm font-medium whitespace-nowrap text-ink-secondary transition-colors duration-150 hover:bg-raised hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-accent aria-[current=page]:text-ink-primary md:min-h-9 md:px-3"
          >
            <link.Icon size={18} strokeWidth={1.5} aria-hidden className="md:hidden" />
            <span className="sr-only md:not-sr-only">{link.label}</span>
            {link.href === "/cards" && <DueCardsBadge />}
          </Link>
        ))}
      </nav>
      <ThemeToggle />
    </header>
  );
}
