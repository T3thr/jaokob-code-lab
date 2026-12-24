import type { Metadata } from "next";
import { CodexCatalog } from "@/components/CodexCatalog";
import { TopBar } from "@/components/TopBar";
import { lessonParams, loadLesson } from "@/lib/curriculum";

export const metadata: Metadata = { title: "คลังความรู้" };

export default function CodexPage() {
  const lessons = lessonParams().map(({ lang, track, lesson }) => ({
    key: `${lang}/${track}/${lesson}`,
    titleTh: loadLesson(lang, track, lesson).lesson.titleTh,
  }));
  return (
    <div className="min-h-dvh">
      <TopBar current="/codex" />
      <main className="mx-auto grid max-w-[960px] gap-6 px-4 py-8 md:px-6">
        <header className="grid gap-2">
          <h1 className="text-2xl leading-[1.3] font-semibold md:text-3xl">คลังความรู้</h1>
          <p className="max-w-[640px] text-sm leading-6 text-ink-secondary">
            พอรันโค้ดในบทเรียนหรือแบบฝึกผ่าน คีย์เวิร์ดและคำสั่งที่ใช้จริงในโค้ดนั้นก็จะปลดล็อกที่นี่ ทุกอย่างเก็บไว้ในเบราว์เซอร์นี้เท่านั้น
          </p>
        </header>
        <CodexCatalog lessons={lessons} />
      </main>
    </div>
  );
}
