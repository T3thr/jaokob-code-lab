"use client";

import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import {
  type AnchorHTMLAttributes,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CardPreview, HistoryPreview, LessonPreview, LexiconPreview, PreviewEntry, PreviewRegistry } from "@/lib/preview-registry";
import { previewKey } from "@/lib/preview-key";
import { Dialog } from "./Dialog";
import { TermBody, TermTitle, useTermSpeech } from "./studio/LexiconTerm";

/** Previews kept for "back"; the oldest drops off, so a long wander never grows the page's memory. */
export const MAX_STACK = 16;

interface Peek {
  registry: PreviewRegistry;
  /** Shows an entry: anchored to `anchor` when closed, in place of the current view when open. */
  open: (key: string, anchor: HTMLElement) => void;
}

const PeekContext = createContext<Peek | null>(null);

/** The page's peek popover, or null outside a <PeekProvider> (the docs portal). */
export const usePeek = () => useContext(PeekContext);

/** Owns the page's one preview dialog. Links inside it replace its view, so modals never stack (W4-03). */
export function PeekProvider({ registry, children }: { registry: PreviewRegistry; children: ReactNode }) {
  const [{ stack, anchor }, setPeek] = useState<{ stack: string[]; anchor: HTMLElement | null }>({ stack: [], anchor: null });
  const view = useRef<HTMLDivElement>(null);
  const shown = useRef<string>(undefined);
  const key = stack.at(-1);
  const entry = key === undefined ? undefined : registry[key];

  const open = useCallback((next: string, from: HTMLElement) => {
    setPeek((peek) => {
      if (!peek.stack.length) return { stack: [next], anchor: from };
      return peek.stack.at(-1) === next ? peek : { ...peek, stack: [...peek.stack, next].slice(-MAX_STACK) };
    });
  }, []);
  const close = () => setPeek({ stack: [], anchor: null });
  const peek = useMemo(() => ({ registry, open }), [registry, open]);

  // The link or Back button that swapped the view is gone, so focus goes to the dialog, which reads its new title.
  useEffect(() => {
    const swapped = shown.current !== undefined && key !== undefined && shown.current !== key;
    shown.current = key;
    if (!swapped) return;
    const panel = view.current?.closest<HTMLElement>('[role="dialog"]');
    panel?.scrollTo?.(0, 0);
    panel?.focus();
  }, [key]);

  // The IPA and looped Thai glyphs load on first use, which may be a peek with no network: fetch them with the page.
  useEffect(() => {
    if (!document.fonts) return;
    const terms = Object.values(registry).filter((item) => item.kind === "lexicon");
    const style = getComputedStyle(document.documentElement);
    for (const [stack, text] of [
      ["--cp-font-mono", terms.map((term) => term.ipa).join("")],
      ["--cp-font-looped", terms.map((term) => term.thaiPhonetic).join("")],
    ] as const) {
      const family = style.getPropertyValue(stack).split(",")[0]?.trim();
      // A failed font only costs its glyphs' shape: the stack's next family draws them.
      if (family && text) document.fonts.load(`16px ${family}`, text).catch(() => {});
    }
  }, [registry]);

  return (
    <PeekContext value={peek}>
      {children}
      <Dialog open={entry !== undefined} onClose={close} variant="popover" anchor={anchor} title={entry && <Title entry={entry} />}>
        {entry && (
          <div ref={view} className="grid gap-4 text-sm leading-[22px]">
            {stack.length > 1 && (
              <button
                type="button"
                onClick={() => setPeek((peek) => ({ ...peek, stack: peek.stack.slice(0, -1) }))}
                className="-ml-2 inline-flex min-h-11 items-center gap-2 justify-self-start rounded-[8px] px-2 font-medium text-ink-secondary transition-colors duration-150 hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent md:min-h-9"
              >
                <ArrowLeftIcon size={16} strokeWidth={1.5} aria-hidden />
                ย้อนกลับ
              </button>
            )}
            {entry.kind === "lexicon" ? (
              <TermView key={entry.id} entry={entry} />
            ) : (
              <>
                {entry.kind === "card" ? <CardView entry={entry} /> : <PageView entry={entry} />}
                {/* No prefetch: a peek must not touch the network. */}
                <Link
                  href={entry.href}
                  prefetch={false}
                  onClick={close}
                  className="inline-flex min-h-11 items-center justify-self-start rounded-[8px] border border-hairline-strong bg-raised px-3 font-medium transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-accent md:min-h-9"
                >
                  เปิดอ่านเต็ม
                </Link>
                {entry.kind === "lesson" && <Related page={entry.href.split("#")[0] ?? entry.href} />}
              </>
            )}
          </div>
        )}
      </Dialog>
    </PeekContext>
  );
}

/** Lesson titles are authored as "Stage N: …"; the eyebrow already names the stage. */
const bare = (title: string) => title.replace(/^Stage \d+:\s*/, "");

function Title({ entry }: { entry: PreviewEntry }) {
  if (entry.kind === "lexicon") return <TermTitle entry={entry} />;
  return <span className="block py-3">{bare(entry.titleTh)}</span>;
}

function TermView({ entry }: { entry: LexiconPreview }) {
  return <TermBody entry={entry} speech={useTermSpeech(entry.termEn, true)} />;
}

function CardView({ entry }: { entry: CardPreview }) {
  return (
    <>
      <div className="grid gap-1">
        <p className="flex items-center gap-3 font-mono text-xs text-ink-muted">
          <span className="min-w-0 flex-1 truncate">{entry.id}</span>
          <span className="text-warn">
            <span className="sr-only">หลักฐานระดับ </span>
            {entry.evidenceTier}
          </span>
          <span>Stage {entry.stageNumber}</span>
        </p>
        <p className="font-mono text-xs text-ink-muted">{entry.titleEn}</p>
      </div>
      <p className="wrap-anywhere">{entry.summaryTh}</p>
      <div>
        <p className="text-xs text-ink-muted">คำถามทบทวน</p>
        <p className="wrap-anywhere text-ink-secondary">{entry.reviewQuestionTh}</p>
      </div>
    </>
  );
}

function PageView({ entry }: { entry: LessonPreview | HistoryPreview }) {
  return (
    <div className="grid gap-1">
      <p className="font-mono text-xs text-ink-muted">
        {entry.kind === "lesson" ? `Stage ${entry.stageNumber} · ${entry.trackTitleTh}` : "ชั้นที่ 1 · ที่มา"}
      </p>
      {entry.sectionTitleTh && <h3 className="text-base font-medium">{entry.sectionTitleTh}</h3>}
      <p className="wrap-anywhere text-ink-secondary">{entry.excerptTh}</p>
    </div>
  );
}

const PILL =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-[8px] border border-hairline px-3 py-1.5 text-link transition-colors duration-150 hover:bg-tint focus-visible:outline-2 focus-visible:outline-accent md:min-h-9";

/** Cards and terms of a lesson; its sections share the lists the lesson's own entry holds. */
function Related({ page }: { page: string }) {
  const lesson = usePeek()?.registry[page];
  if (lesson?.kind !== "lesson") return null;
  const groups = [
    { label: "การ์ดในบท", mono: false, links: lesson.relatedCards?.map((card) => ({ key: card.href, href: card.href, text: card.titleTh })) },
    {
      label: "ศัพท์ในบท",
      mono: true,
      links: lesson.relatedLexicon?.map((term) => ({ key: `lexicon:${term.id}`, href: `${page}#lexicon`, text: term.termEn })),
    },
  ];
  return groups.map(
    ({ label, mono, links }) =>
      links?.length ? (
        <div key={label} className="grid gap-2">
          <p className="text-xs text-ink-muted">{label}</p>
          <ul className="flex flex-wrap gap-2">
            {links.map((link) => (
              <li key={link.key}>
                <PeekLink href={link.href} entryKey={link.key} className={mono ? `${PILL} font-mono` : PILL}>
                  {link.text}
                </PeekLink>
              </li>
            ))}
          </ul>
        </div>
      ) : null,
  );
}

/**
 * A real link to `href` whose plain click peeks at it instead. Modified and middle clicks stay the
 * browser's own, and an href without a preview, or a page without a provider, gets a normal <Link>.
 */
export function PeekLink({
  href,
  entryKey = href,
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  /** The entry to show when it is not the href's own: a term lives on its lesson's page. */
  entryKey?: string;
}) {
  const peek = usePeek();
  const key = peek ? previewKey(peek.registry, entryKey) : undefined;
  if (!peek || key === undefined)
    return (
      <Link href={href} {...rest}>
        {children}
      </Link>
    );
  return (
    <a
      {...rest}
      href={href}
      aria-haspopup="dialog"
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        // Safari does not focus a clicked link, and the dialog returns focus to whatever had it.
        event.currentTarget.focus({ preventScroll: true });
        peek.open(key, event.currentTarget);
      }}
    >
      {children}
    </a>
  );
}

/** <CardRef id="CARD-OP-BITMASK" /> in a lesson body peeks at that card; an unknown id reads as plain text. */
export function CardRef({ id, children }: { id: string; children?: ReactNode }) {
  const href = `/cards#${id}`;
  const entry = usePeek()?.registry[href];
  return entry?.kind === "card" ? <PeekLink href={href}>{children ?? entry.titleTh}</PeekLink> : (children ?? id);
}
