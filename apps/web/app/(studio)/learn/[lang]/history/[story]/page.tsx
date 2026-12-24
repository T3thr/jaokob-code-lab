import { readFileSync } from "node:fs";
import { join } from "node:path";
import defaultMdxComponents from "fumadocs-ui/mdx";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { contentAnchor } from "@/components/ContentAnchor";
import { PeekProvider } from "@/components/PeekPreview";
import { ScrollTable } from "@/components/ScrollTable";
import { TopBar } from "@/components/TopBar";
import { CurriculumError, historyParams, historyPath, LANGUAGES_ROOT } from "@/lib/curriculum";
import { buildPreviewRegistry, pickPagePreviewRegistry } from "@/lib/preview-registry";
import { lessonBodies } from "@/lib/source";

interface Props {
  params: Promise<{ lang: string; story: string }>;
}

async function storyOf(params: Props["params"]) {
  const { lang, story } = await params;
  let path: string;
  try {
    path = historyPath(lang, story);
  } catch (error) {
    if (error instanceof CurriculumError) notFound();
    throw error;
  }
  const entry = lessonBodies.get(path);
  if (!entry) notFound();
  return { lang, path, entry };
}

/** A language's history story (layer 1 of every lesson links here). */
export default async function HistoryPage({ params }: Props) {
  const { lang, path, entry } = await storyOf(params);
  const { body: Body } = await entry.load();
  const mdx = readFileSync(join(LANGUAGES_ROOT, path), "utf8");
  return (
    <PeekProvider registry={pickPagePreviewRegistry(buildPreviewRegistry(lang), path, mdx)}>
      <div className="min-h-dvh">
        <TopBar />
        <main className="mx-auto max-w-[760px] px-4 py-8 md:px-6">
          <p className="mb-4 font-mono text-xs text-ink-muted">ชั้นที่ 1 · ที่มา</p>
          <article className="prose max-w-none min-w-0">
            <Body components={{ ...defaultMdxComponents, table: ScrollTable, a: contentAnchor(path) }} />
          </article>
        </main>
      </div>
    </PeekProvider>
  );
}

export const dynamicParams = false;

export function generateStaticParams() {
  return historyParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { entry } = await storyOf(params);
  return { title: entry.title };
}
