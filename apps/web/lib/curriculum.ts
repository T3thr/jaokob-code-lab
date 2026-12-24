// Server-only curriculum loader (DR-W4-002): discovers content/languages/ at request or build time,
// so a new language folder needs no app change. Every route or body slug passes KebabSlugSchema
// (400) and every file it reaches must realpath inside its language folder (404).
import { type Dirent, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import {
  type Card,
  CardSchema,
  KebabSlugSchema,
  type LanguageManifest,
  LanguageManifestSchema,
  type LessonManifest,
  LessonManifestSchema,
  type LexiconEntry,
  LexiconFileSchema,
  type TrackManifest,
  TrackManifestSchema,
} from "@cp/curriculum-schema";
import { parse } from "yaml";

/** content/languages/ of this monorepo; Next.js runs build and start from apps/web. */
export const LANGUAGES_ROOT = resolve(process.cwd(), "../../content/languages");
const TEMPLATE = "_template";

export class CurriculumError extends Error {
  readonly status: 400 | 404;

  constructor(status: 400 | 404, message: string) {
    super(message);
    this.status = status;
  }
}

/** A slug from a URL or request body: kebab-case or 400, so "..", "%2F" and dotfiles never reach the disk. */
export function slugOf(value: unknown, what: string): string {
  const parsed = KebabSlugSchema.safeParse(value);
  if (!parsed.success) throw new CurriculumError(400, `${what} must be a kebab-case slug`);
  return parsed.data;
}

const notFound = (what: string) => new CurriculumError(404, `${what} not found`);

/** Real path of base/...parts: it must exist and stay inside base once symlinks resolve. */
function inside(base: string, ...parts: string[]): string {
  let real: string;
  try {
    real = realpathSync(join(base, ...parts));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") throw notFound(parts.join("/"));
    throw error;
  }
  if (!real.startsWith(`${realpathSync(base)}${sep}`)) throw notFound(parts.join("/"));
  return real;
}

const readYaml = (file: string): unknown => parse(readFileSync(file, "utf8"));
const realDirs = (dir: string) =>
  readdirSync(dir, { withFileTypes: true }).filter((entry: Dirent) => entry.isDirectory());
/** Regular *.yaml files of a folder; Dirent.isFile() is false for symlinks, so each stays inside it. */
const yamlFiles = (dir: string) =>
  readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".yaml"))
    .map((entry) => join(dir, entry.name))
    .sort();

/** Language folders, minus _template, dotfiles, symlinks and non-slug names. */
export function listLanguages(root = LANGUAGES_ROOT): string[] {
  return realDirs(root)
    .map((entry) => entry.name)
    .filter((name) => name !== TEMPLATE && KebabSlugSchema.safeParse(name).success)
    .sort();
}

function languageDir(langSlug: unknown, root: string) {
  const lang = slugOf(langSlug, "lang");
  if (!listLanguages(root).includes(lang)) throw notFound(`language ${lang}`);
  return inside(root, lang);
}

export function loadLanguage(langSlug: unknown, root = LANGUAGES_ROOT): LanguageManifest {
  return LanguageManifestSchema.parse(readYaml(inside(languageDir(langSlug, root), "language.yaml")));
}

export function loadTrack(
  langSlug: unknown,
  trackSlug: unknown,
  root = LANGUAGES_ROOT,
): { language: LanguageManifest; track: TrackManifest } {
  const language = loadLanguage(langSlug, root);
  const trackId = slugOf(trackSlug, "track");
  if (!language.trackIds.includes(trackId)) throw notFound(`track ${trackId}`);
  const dir = languageDir(language.id, root);
  const track = TrackManifestSchema.parse(readYaml(inside(dir, "tracks", trackId, "track.yaml")));
  return { language, track };
}

/** Every lexicon entry of a language by id (lexicon/*.yaml). */
export function loadLexicon(langSlug: unknown, root = LANGUAGES_ROOT): Map<string, LexiconEntry> {
  const dir = inside(languageDir(langSlug, root), "lexicon");
  const entries = yamlFiles(dir).flatMap((file) => LexiconFileSchema.parse(readYaml(file)).entries);
  return new Map(entries.map((entry) => [entry.id, entry]));
}

/** Every IC-Datasheet card of a language (cards/*.yaml), by stage then id. */
export function loadCards(langSlug: unknown, root = LANGUAGES_ROOT): Card[] {
  const dir = inside(languageDir(langSlug, root), "cards");
  return yamlFiles(dir)
    .map((file) => CardSchema.parse(readYaml(file)))
    .sort((a, b) => a.stageNumber - b.stageNumber || a.id.localeCompare(b.id));
}

export interface LessonSummary {
  moduleId: string;
  stageNumber: number;
  titleTh: string;
  titleEn: string;
}

export interface LessonBundle {
  language: LanguageManifest;
  track: TrackManifest;
  lesson: LessonManifest;
  starterCode: string;
  /** The lesson's layers.lexicon entries, in lesson order. */
  lexicon: LexiconEntry[];
  /** Cards this lesson unlocks. */
  unlockCards: Card[];
  /** Every lesson of the track, for navigation. */
  trackLessons: LessonSummary[];
  /** lesson.mdx relative to content/languages, the key of the compiled MDX collection. */
  mdxPath: string;
}

function readLesson(dir: string, trackId: string, moduleId: string): LessonManifest {
  return LessonManifestSchema.parse(
    readYaml(inside(dir, "tracks", trackId, "modules", moduleId, "lesson.yaml")),
  );
}

export function loadLesson(
  langSlug: unknown,
  trackSlug: unknown,
  lessonSlug: unknown,
  root = LANGUAGES_ROOT,
): LessonBundle {
  const { language, track } = loadTrack(langSlug, trackSlug, root);
  const moduleId = slugOf(lessonSlug, "lesson");
  if (!track.moduleIds.includes(moduleId)) throw notFound(`lesson ${moduleId}`);
  const dir = languageDir(language.id, root);
  const lesson = readLesson(dir, track.id, moduleId);
  const moduleParts = ["tracks", track.id, "modules", moduleId];
  const lab = lesson.layers.guidedLab;
  const starterCode = readFileSync(inside(dir, ...moduleParts, lab.starterCodePath), "utf8");
  inside(dir, ...moduleParts, "lesson.mdx");
  // Exercises open ready to edit: a starter kept in a file is read into starterCode here.
  for (const exercise of lesson.exercises ?? [])
    if (exercise.starterCodePath)
      exercise.starterCode = readFileSync(inside(dir, ...moduleParts, exercise.starterCodePath), "utf8");

  const lexicon = loadLexicon(language.id, root);
  const cards = loadCards(language.id, root);
  return {
    language,
    track,
    lesson,
    starterCode,
    lexicon: lesson.layers.lexicon.map((id) => {
      const entry = lexicon.get(id);
      if (!entry) throw new Error(`lexicon entry ${id} of ${lesson.id} is missing`);
      return entry;
    }),
    unlockCards: cards.filter((card) => lab.unlockCardIds.includes(card.id)),
    trackLessons: track.moduleIds.map((id) => {
      const { stageNumber, titleTh, titleEn } = readLesson(dir, track.id, id);
      return { moduleId: id, stageNumber, titleTh, titleEn };
    }),
    mdxPath: [language.id, ...moduleParts, "lesson.mdx"].join("/"),
  };
}

/** Where a card opens: a lesson whose checks unlock it. */
export interface CardLesson {
  cardId: string;
  trackId: string;
  stageNumber: number;
  href: string;
}

/** Every lesson that unlocks a card, over all tracks of a language in manifest order. */
export function loadCardLessons(langSlug: unknown, root = LANGUAGES_ROOT): CardLesson[] {
  const language = loadLanguage(langSlug, root);
  const dir = languageDir(language.id, root);
  return language.trackIds.flatMap((trackId) =>
    loadTrack(language.id, trackId, root).track.moduleIds.flatMap((moduleId) => {
      const { stageNumber, layers } = readLesson(dir, trackId, moduleId);
      const href = `/learn/${language.id}/${trackId}/${moduleId}`;
      return layers.guidedLab.unlockCardIds.map((cardId) => ({ cardId, trackId, stageNumber, href }));
    }),
  );
}

/** Route params of every lesson of every discovered language, for static generation. */
export function lessonParams(root = LANGUAGES_ROOT) {
  return listLanguages(root).flatMap((lang) =>
    loadLanguage(lang, root).trackIds.flatMap((trackId) =>
      loadTrack(lang, trackId, root).track.moduleIds.map((lesson) => ({
        lang,
        track: trackId,
        lesson,
      })),
    ),
  );
}

/** History stories of a language (history/<story>.mdx), as route params. */
export function historyParams(root = LANGUAGES_ROOT) {
  return listLanguages(root).flatMap((lang) => {
    let names: string[];
    try {
      names = readdirSync(inside(root, lang, "history"));
    } catch (error) {
      if (error instanceof CurriculumError) return [];
      throw error;
    }
    return names
      .filter((name) => name.endsWith(".mdx"))
      .map((name) => name.slice(0, -".mdx".length))
      .filter((story) => KebabSlugSchema.safeParse(story).success)
      .map((story) => ({ lang, story }));
  });
}

/** Validated path of history/<story>.mdx relative to content/languages, the compiled MDX key. */
export function historyPath(langSlug: unknown, storySlug: unknown, root = LANGUAGES_ROOT): string {
  const lang = loadLanguage(langSlug, root).id;
  const story = slugOf(storySlug, "story");
  inside(languageDir(lang, root), "history", `${story}.mdx`);
  return `${lang}/history/${story}.mdx`;
}

/**
 * Real path of an authored Wokwi diagram, tracks/<track>/circuits/<name>.diagram.json: the name
 * must be kebab-case (400) and the file must exist inside that circuits folder (404).
 */
export function circuitFile(
  langSlug: unknown,
  trackSlug: unknown,
  fileName: unknown,
  root = LANGUAGES_ROOT,
): string {
  const { language, track } = loadTrack(langSlug, trackSlug, root);
  const name = typeof fileName === "string" ? /^(.*)\.diagram\.json$/.exec(fileName)?.[1] : undefined;
  const slug = slugOf(name, "circuit file");
  return inside(languageDir(language.id, root), "tracks", track.id, "circuits", `${slug}.diagram.json`);
}
