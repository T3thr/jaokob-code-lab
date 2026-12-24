import type { Metadata } from "next";
import { CardDeck } from "@/components/cards/CardDeck";
import { TopBar } from "@/components/TopBar";
import { listLanguages, loadCardLessons, loadCards, loadLanguage, loadTrack } from "@/lib/curriculum";

export const metadata: Metadata = { title: "การ์ดสะสม IC-Datasheet" };

export default function CardsPage() {
  const languages = listLanguages();
  const cards = languages.flatMap((lang) => loadCards(lang));
  const lessons = languages.flatMap((lang) => loadCardLessons(lang));
  const tracks = languages.flatMap((lang) =>
    loadLanguage(lang).trackIds.map((id) => ({ id, titleTh: loadTrack(lang, id).track.titleTh })),
  );
  return (
    <div className="min-h-dvh">
      <TopBar current="/cards" />
      <main className="mx-auto grid max-w-[1200px] gap-6 px-4 py-8 md:px-6">
        <header className="grid gap-2">
          <h1 className="text-2xl leading-[1.3] font-semibold md:text-3xl">การ์ดสะสม IC-Datasheet</h1>
          <p className="max-w-[640px] text-sm text-ink-secondary">
            ผ่านชุดตรวจของแต่ละด่านแล้วการ์ดจะเข้ามาในคลัง ทบทวนทีละใบตามรอบ Spaced Repetition ทุกอย่างเก็บไว้ในเบราว์เซอร์นี้เท่านั้น
          </p>
        </header>
        <CardDeck cards={cards} lessons={lessons} tracks={tracks} />
      </main>
    </div>
  );
}
