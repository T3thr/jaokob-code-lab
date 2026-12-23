import { BenchSchematic } from "@/components/BenchSchematic";
import { type EntryTrack, HomeEntry } from "@/components/HomeEntry";
import { TopBar } from "@/components/TopBar";
import { listLanguages, loadLanguage, loadLesson, loadTrack } from "@/lib/curriculum";

/** Every discovered track with its stages, so a new language appears here without code changes. */
function entryTracks(): EntryTrack[] {
  return listLanguages().flatMap((lang) =>
    loadLanguage(lang).trackIds.flatMap((trackId) => {
      const { track } = loadTrack(lang, trackId);
      const first = track.moduleIds[0];
      if (!first) return [];
      const { trackLessons } = loadLesson(lang, trackId, first);
      return [
        {
          key: `${lang}/${trackId}`,
          href: `/learn/${lang}/${trackId}/${first}`,
          titleTh: track.titleTh,
          mode: track.workbenchMode,
          stages: trackLessons.map(({ stageNumber, titleTh }) => ({ stageNumber, titleTh })),
        },
      ];
    }),
  );
}

export default function Home() {
  const tracks = entryTracks();
  const maxStage = Math.max(0, ...tracks.flatMap((track) => track.stages.map((stage) => stage.stageNumber)));
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main className="mx-auto grid max-w-[1280px] gap-12 px-4 py-10 md:px-8 md:py-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,560px)] xl:items-center xl:gap-16">
        <section className="grid min-w-0 gap-8">
          <div className="grid gap-4">
            <p className="font-mono text-xs text-ink-muted">{`Stage 0 ถึง ${maxStage} · ภาษา C และ ESP32 · ไม่ต้องสมัครสมาชิก`}</p>
            <h1 className="max-w-[640px] text-3xl leading-[1.3] font-semibold md:text-4xl">
              เขียนภาษา C ตั้งแต่บิตแรก จนเห็นไฟ LED บน ESP32 ติดเพราะโค้ดของคุณ
            </h1>
            <p className="max-w-[600px] text-base leading-7 text-ink-secondary">
              อ่านบทเรียนภาษาไทยพร้อมกดฟังเสียงอ่านศัพท์อังกฤษ รันโค้ดในเบราว์เซอร์แล้วดูค่าในหน่วยความจำเปลี่ยนไปทีละบรรทัด
              ต่อวงจรบนบอร์ด ESP32 จำลองได้โดยไม่ต้องมีบอร์ดจริง พอติดตรงไหน เจ้ากบก็จะถามกลับทีละขั้นจนคุณหาคำตอบเจอเอง
            </p>
          </div>
          <HomeEntry tracks={tracks} />
        </section>
        <BenchSchematic />
      </main>
    </div>
  );
}
