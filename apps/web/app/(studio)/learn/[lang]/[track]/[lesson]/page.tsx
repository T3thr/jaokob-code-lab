import { readFileSync } from "node:fs";
import { join } from "node:path";
import defaultMdxComponents from "fumadocs-ui/mdx";
import type { Metadata } from "next";
import type { ComponentProps } from "react";
import { notFound } from "next/navigation";
import { contentAnchor } from "@/components/ContentAnchor";
import {
  BitFieldDiagram,
  FlowDiagram,
  MemoryLayoutDiagram,
  PinoutWiringDiagram,
  TimingDiagram,
} from "@/components/diagrams";
import { CardRef, PeekProvider } from "@/components/PeekPreview";
import { ScrollTable } from "@/components/ScrollTable";
import { CodeAnatomy } from "@/components/studio/CodeAnatomy";
import { CompareCode } from "@/components/studio/CompareCode";
import { MentalModelSlot } from "@/components/studio/explorables";
import { IpoPlanner } from "@/components/studio/IpoPlanner";
import { DeepDive, TrapCard } from "@/components/studio/LessonBlocks";
import { Term } from "@/components/studio/LexiconTerm";
import { StepWalkthrough } from "@/components/studio/StepWalkthrough";
import { Studio } from "@/components/studio/Studio";
import { TryCode } from "@/components/studio/TryCode";
import { toClientLesson } from "@/components/studio/types";
import { WarmupSlot } from "@/components/studio/Warmup";
import {
  CurriculumError,
  LANGUAGES_ROOT,
  lessonParams,
  loadCards,
  loadLesson,
  loadTrack,
} from "@/lib/curriculum";
import { buildPreviewRegistry, pickPagePreviewRegistry } from "@/lib/preview-registry";
import { lessonBodies } from "@/lib/source";

interface Props {
  params: Promise<{ lang: string; track: string; lesson: string }>;
}

/** Bad slugs (400) and unknown lessons (404) both render the not-found page. */
async function bundleOf(params: Props["params"]) {
  const { lang, track, lesson } = await params;
  try {
    return loadLesson(lang, track, lesson);
  } catch (error) {
    if (error instanceof CurriculumError) notFound();
    throw error;
  }
}

export default async function LessonPage({ params }: Props) {
  const bundle = await bundleOf(params);
  const { language, track, lesson } = bundle;
  const entry = lessonBodies.get(bundle.mdxPath);
  if (!entry) notFound();
  const { body: Body, toc } = await entry.load();
  // Predict and Parsons sit where the lesson authors them, after the history and mental model.
  const warmupInBody = toc.some((item) => item.url === "#primm-predict");
  const mentalModelId = lesson.layers.mentalModel.mdxSectionId;
  const mentalModelInBody = toc.some((item) => item.url === `#${mentalModelId}`);
  // A lesson may place <MentalModelSlot /> itself, after its own intro; the rest get it under the heading.
  const mdx = readFileSync(join(LANGUAGES_ROOT, bundle.mdxPath), "utf8");
  const slotUnderHeading = !mdx.includes("<MentalModelSlot");
  const H2 = defaultMdxComponents.h2;
  const tracks = language.trackIds.map((id) => {
    const other = loadTrack(language.id, id).track;
    return {
      id,
      titleTh: other.titleTh,
      workbenchMode: other.workbenchMode,
      firstLesson: other.moduleIds[0] ?? "",
    };
  });
  return (
    <PeekProvider registry={pickPagePreviewRegistry(buildPreviewRegistry(language.id), bundle.mdxPath, mdx)}>
      <Studio
        lang={language.id}
        trackId={track.id}
        moduleId={lesson.moduleId}
        trackTitleTh={track.titleTh}
        lesson={toClientLesson(lesson)}
        starterCode={bundle.starterCode}
        lexicon={bundle.lexicon}
        unlockCards={bundle.unlockCards.map(({ id, titleTh }) => ({ id, titleTh }))}
        trackLessons={bundle.trackLessons}
        tracks={tracks}
        cardsTotal={loadCards(language.id).length}
        warmupInBody={warmupInBody}
        mentalModelInBody={mentalModelInBody}
      >
        {/* The Studio header is the page h1 (lesson.yaml titleTh); the MDX "# title" line repeats it. */}
        <Body
          components={{
            ...defaultMdxComponents,
            DeepDive,
            TrapCard,
            TryCode,
            MentalModelSlot,
            StepWalkthrough,
            CompareCode,
            CodeAnatomy,
            IpoPlanner,
            Term,
            CardRef,
            MemoryLayoutDiagram,
            BitFieldDiagram,
            FlowDiagram,
            TimingDiagram,
            PinoutWiringDiagram,
            h1: () => null,
            h2: (props: ComponentProps<"h2">) => (
              <>
                <H2 {...props} />
                {slotUnderHeading && props.id === mentalModelId && <MentalModelSlot />}
                {props.id === "primm-predict" && <WarmupSlot />}
              </>
            ),
            table: ScrollTable,
            a: contentAnchor(bundle.mdxPath),
          }}
        />
      </Studio>
    </PeekProvider>
  );
}

export const dynamicParams = false;

export function generateStaticParams() {
  return lessonParams();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lesson, track } = await bundleOf(params);
  return { title: `${lesson.titleTh} · ${track.titleTh}`, description: lesson.titleEn };
}
