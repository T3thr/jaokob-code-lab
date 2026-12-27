// Server-only: everything the Peek popover can show about one language, read through curriculum.ts at
// build time, so slug validation and folder containment hold and nothing outside content/languages/ gets in.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Card, LexiconEntry } from "@cp/curriculum-schema";
import { getTableOfContents } from "fumadocs-core/content/toc";
import {
  historyParams,
  historyPath,
  LANGUAGES_ROOT,
  loadCards,
  loadLanguage,
  loadLesson,
  loadLexicon,
  loadTrack,
} from "./curriculum";
import { resolveContentLink } from "./lesson-links";
import { previewKey } from "./preview-key";

/** Characters of a page intro, and of each section: there are ten sections to a page. */
const EXCERPT_MAX = 200;
const SECTION_EXCERPT_MAX = 120;
const defaultRegistryCache = new Map<string, PreviewRegistry>();

export type LexiconPreview = { kind: "lexicon"; href: string } & Pick<
  LexiconEntry,
  "id" | "termEn" | "partOfSpeech" | "ipa" | "thaiPhonetic" | "literalRootTh" | "csMeaningTh" | "historyNoteTh"
>;
export type CardPreview = { kind: "card"; href: string; reviewQuestionTh: string } & Pick<
  Card,
  "id" | "titleTh" | "titleEn" | "stageNumber" | "evidenceTier" | "summaryTh"
>;
export interface LessonPreview {
  kind: "lesson";
  href: string;
  titleTh: string;
  stageNumber: number;
  trackTitleTh: string;
  /** Set on a `#section` entry, absent on the lesson's own. */
  sectionTitleTh?: string;
  excerptTh: string;
  /** Only on the lesson's own entry. */
  relatedCards?: { id: string; titleTh: string; href: string }[];
  relatedLexicon?: { id: string; termEn: string }[];
}
export interface HistoryPreview {
  kind: "history";
  href: string;
  titleTh: string;
  sectionTitleTh?: string;
  excerptTh: string;
}
export type PreviewEntry = LexiconPreview | CardPreview | LessonPreview | HistoryPreview;
/** By canonical href, or `lexicon:<id>` for a term, which has no page of its own. */
export type PreviewRegistry = Record<string, PreviewEntry>;

const words = new Intl.Segmenter("th", { granularity: "word" });
const graphemes = new Intl.Segmenter("th", { granularity: "grapheme" });

/** Cuts at a word boundary, or inside a first word that is too long by itself, but never inside a Thai cluster. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const lastEnd = (segmenter: Intl.Segmenter) => {
    let end = 0;
    for (const { index, segment } of segmenter.segment(text)) {
      if (index + segment.length >= max) break;
      end = index + segment.length;
    }
    return end;
  };
  return `${text.slice(0, lastEnd(words) || lastEnd(graphemes)).trimEnd()}…`;
}

const withoutFences = (mdx: string) => mdx.replace(/^[ \t]*(`{3,}|~{3,}).*\n[\s\S]*?^[ \t]*\1.*$/gm, "");

/** A code span, kept whole, or a JSX or HTML tag with its attributes; `<stdio.h>` in code is not a tag. */
const CODE_OR_TAG = /(`+)[\s\S]*?\1|(?<!\\)<\/?[A-Za-z][\w.]*(?:\s+[\w-]+(?:=(?:"[^"]*"|'[^']*'|\{[^}]*\}))?)*\s*\/?>/g;

const inline = (text: string) =>
  text
    .replace(CODE_OR_TAG, (match, code) => (code ? match : ""))
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|`|~~/g, "")
    .replace(/\\([|*_`<>[\]\\])/g, "$1");

/** What a section of nothing but tables or trap cards is about: its first two columns, or its misconceptions. */
function tabular(mdx: string): string {
  const rows = mdx.split("\n").filter((line) => line.startsWith("|"));
  const body = rows.slice(rows.findIndex((row) => /^\|[\s:|-]+$/.test(row)) + 1);
  const cells = body.map((row) => row.split(/(?<!\\)\|/).slice(1, 3).map((cell) => cell.trim()).join(": "));
  const beliefs = [...mdx.matchAll(/^\s*belief=\{<>([\s\S]*?)<\/>\}$/gm)].map(([, jsx = ""]) =>
    jsx.replace(/\{(["'`])(.*?)\1\}/g, "`$2`"),
  );
  // Labelled: a misconception quoted bare would read as a fact.
  return [...cells, ...(beliefs.length ? [`ที่มักเข้าใจผิด: ${beliefs.join(" · ")}`] : [])].join(" · ");
}

/**
 * Without block components written as one self-closing tag, however many lines their props take: a `/>` inside
 * a prop's string or braces does not end the tag. <Term> and <CardRef> sit in running text, so they stay.
 */
function withoutBlocks(mdx: string): string {
  let kept = "";
  let from = 0;
  for (const { index } of mdx.matchAll(/^[ \t]*<(?!Term\b|CardRef\b)[A-Z]/gm)) {
    if (index < from) continue;
    let depth = 0;
    for (const token of mdx.slice(index).matchAll(/"(?:[^"\\]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`|[{}]|\/?>/g)) {
      if (token[0] === "{") depth++;
      else if (token[0] === "}") depth--;
      else if (depth === 0 && token[0].endsWith(">")) {
        const end = index + token.index + token[0].length;
        // Only a tag alone on its lines is a block; an opening tag goes with its closing one below.
        if (token[0] === "/>" && /^[ \t]*(?:\n|$)/.test(mdx.slice(end))) {
          kept += mdx.slice(from, index);
          from = end;
        }
        break;
      }
    }
  }
  return kept + mdx.slice(from);
}

/** The leading prose of an MDX fragment as one plain line, without code, tables, components or markdown syntax. */
export function excerptOf(mdx: string, max = EXCERPT_MAX): string {
  const text = withoutFences(mdx)
    // Collapsed detail is not what the section opens with.
    .replace(/^<DeepDive\b[\s\S]*?^<\/DeepDive>$/gm, "");
  const prose = withoutBlocks(text)
    .replace(/^<\/?(?!Term\b|CardRef\b)[A-Z]\w*(?:\s[^\n]*)?>$/gm, "")
    .replace(/^(?:#{1,6} |\||-{3,}$).*$/gm, "")
    .replace(/^> ?/gm, "")
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, "· ")
    .trim()
    .replace(/^· /, "");
  return clip(inline(prose || tabular(text)).replace(/\s+/g, " ").trim(), max);
}

/** Page intro and every `## ` section of an MDX file. Heading ids come from the plugin that renders them. */
function outline(path: string, root: string) {
  const raw = readFileSync(join(root, path), "utf8").replace(/^---\n[\s\S]*?\n---\n/, "");
  const starts: number[] = [];
  let fence = "";
  let at = 0;
  for (const line of raw.split("\n")) {
    const mark = /^(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark && (!fence || line.trimEnd() === fence)) fence = fence ? "" : mark;
    else if (!fence && line.startsWith("## ")) starts.push(at);
    at += line.length + 1;
  }
  const toc = getTableOfContents(raw);
  const headings = toc.filter((item) => item.depth === 2);
  if (headings.length !== starts.length) throw new Error(`${path}: ${starts.length} sections, ${headings.length} heading ids`);
  return {
    title: String(toc.find((item) => item.depth === 1)?.title ?? ""),
    intro: excerptOf(raw.slice(0, starts[0])),
    sections: headings.map((heading, i) => ({
      hash: heading.url,
      sectionTitleTh: String(heading.title).trim(),
      excerptTh: excerptOf(raw.slice(starts[i], starts[i + 1]), SECTION_EXCERPT_MAX),
    })),
  };
}

export function buildPreviewRegistry(lang: string, root = LANGUAGES_ROOT): PreviewRegistry {
  if (root === LANGUAGES_ROOT) {
    const cached = defaultRegistryCache.get(lang);
    if (cached) return cached;
  }
  const registry: PreviewRegistry = {};
  const language = loadLanguage(lang, root);

  for (const entry of loadLexicon(language.id, root).values()) {
    const { id, termEn, partOfSpeech, ipa, thaiPhonetic, literalRootTh, csMeaningTh, historyNoteTh } = entry;
    registry[`lexicon:${id}`] = {
      kind: "lexicon", id, termEn, partOfSpeech, ipa, thaiPhonetic, literalRootTh, csMeaningTh, historyNoteTh, href: "#lexicon",
    };
  }

  for (const { id, titleTh, titleEn, stageNumber, evidenceTier, summaryTh, review } of loadCards(language.id, root)) {
    const href = `/cards#${id}`;
    registry[href] = { kind: "card", id, titleTh, titleEn, stageNumber, evidenceTier, summaryTh, reviewQuestionTh: review.questionTh, href };
  }

  for (const trackId of language.trackIds)
    for (const moduleId of loadTrack(language.id, trackId, root).track.moduleIds) {
      const { lesson, track, lexicon, unlockCards, mdxPath } = loadLesson(language.id, trackId, moduleId, root);
      const page = `/learn/${language.id}/${trackId}/${moduleId}`;
      const { intro, sections } = outline(mdxPath, root);
      const shared = {
        kind: "lesson",
        titleTh: lesson.titleTh,
        stageNumber: lesson.stageNumber,
        trackTitleTh: track.titleTh,
      } as const;
      registry[page] = {
        ...shared,
        excerptTh: intro,
        href: page,
        relatedCards: unlockCards.map(({ id, titleTh }) => ({ id, titleTh, href: `/cards#${id}` })),
        relatedLexicon: lexicon.map(({ id, termEn }) => ({ id, termEn })),
      };
      for (const { hash, ...section } of sections) registry[page + hash] = { ...shared, ...section, href: page + hash };
    }

  for (const { story } of historyParams(root).filter((param) => param.lang === language.id)) {
    const page = `/learn/${language.id}/history/${story}`;
    const { title, intro, sections } = outline(historyPath(language.id, story, root), root);
    registry[page] = { kind: "history", titleTh: title, excerptTh: intro, href: page };
    for (const { hash, ...section } of sections)
      registry[page + hash] = { kind: "history", titleTh: title, ...section, href: page + hash };
  }
  if (root === LANGUAGES_ROOT) defaultRegistryCache.set(lang, registry);
  return registry;
}

/**
 * The part of a registry one page can reach: the targets its MDX names, then what a lesson's view links
 * to (its cards and terms). Card, term and history views link to nothing further, so the set is closed.
 */
export function pickPagePreviewRegistry(registry: PreviewRegistry, fromPath: string, mdxSource: string): PreviewRegistry {
  const mdx = withoutFences(mdxSource);
  const targets = [
    ...[...mdx.matchAll(/\]\(\s*<?([^)\s>]+)/g)].map(([, href = ""]) => resolveContentLink(fromPath, href, () => undefined)),
    ...[...mdx.matchAll(/<CardRef\b[^>]*?\sid=["']([^"']+)/g)].map(([, id]) => `/cards#${id}`),
    ...[...mdx.matchAll(/<PeekLink\b[^>]*/g)].map(
      ([tag]) => (/\sentryKey=["']([^"']+)/.exec(tag) ?? /\shref=["']([^"']+)/.exec(tag))?.[1],
    ),
  ];
  const keys = new Set<string>();
  for (const target of targets) {
    const key = target ? previewKey(registry, target) : undefined;
    if (key === undefined) continue;
    keys.add(key);
    if (registry[key]?.kind !== "lesson") continue;
    const page = key.split("#")[0] ?? key;
    const lesson = registry[page];
    if (lesson?.kind !== "lesson") continue;
    keys.add(page);
    for (const card of lesson.relatedCards ?? []) keys.add(card.href);
    for (const term of lesson.relatedLexicon ?? []) keys.add(`lexicon:${term.id}`);
  }
  return Object.fromEntries(Object.entries(registry).filter(([key]) => keys.has(key)));
}
