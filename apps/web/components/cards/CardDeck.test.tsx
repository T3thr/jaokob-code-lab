// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadCardLessons, loadCards } from "@/lib/curriculum";
import { CardDeck } from "./CardDeck";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const store = vi.hoisted(() => ({
  cards: vi.fn(async () => [] as { id: string; box: number; dueAt: number; unlockedAt: number }[]),
  status: () => "indexeddb" as const,
}));
vi.mock("@/lib/db", () => ({ learnerStore: () => store }));

const cards = loadCards("c-cpp");
const lessons = loadCardLessons("c-cpp");
const tracks = [
  { id: "university-c", titleTh: "ภาษา C มาตรฐาน" },
  { id: "iot", titleTh: "ระบบสมองกลฝังตัว" },
  { id: "nu-303203", titleTh: "แล็บ 303203" },
  { id: "new-track", titleTh: "สายใหม่" },
];

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function mount(...owned: string[]) {
  store.cards.mockResolvedValue(owned.map((id) => ({ id, box: 1, dueAt: Number.MAX_SAFE_INTEGER, unlockedAt: 0 })));
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root?.render(<CardDeck cards={cards} lessons={lessons} tracks={tracks} />));
  const filters = [...host.querySelectorAll<HTMLButtonElement>("fieldset button")];
  return {
    host,
    filters,
    pick: (label: string) => act(() => filters.find((b) => b.textContent === label)?.click()),
    shown: () => [...host.querySelectorAll("li[id]")].map((li) => li.id),
    link: (id: string) => host.querySelector<HTMLAnchorElement>(`[id="${id}"] a`),
  };
}
const of = (track: string) => cards.filter((card) => card.trackIds.includes(track)).map((card) => card.id);

describe("<CardDeck /> filters (DR-W14-001)", () => {
  it("shows every card first, and names a track it has no short name for by its title", async () => {
    const { filters, shown } = await mount();
    expect(filters.map((b) => b.textContent)).toEqual(["ทั้งหมด", "ภาษา C", "ESP32 IoT", "แล็บ ม.น. 303203", "สายใหม่", "ปลดล็อกแล้ว"]);
    expect(filters.map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "false", "false", "false", "false", "false"]);
    expect(shown()).toEqual(cards.map((card) => card.id));
  });

  it("filters by track and by what is unlocked, and comes back to all", async () => {
    const { pick, shown, host } = await mount("CARD-FSM-SOS");
    pick("ภาษา C");
    expect(shown()).toEqual(of("university-c"));
    pick("ESP32 IoT");
    expect(shown()).toEqual(of("iot"));
    pick("ปลดล็อกแล้ว");
    expect(shown()).toEqual(["CARD-FSM-SOS"]);
    expect(host.textContent).not.toContain("ยังไม่มีการ์ดที่ปลดล็อก");
    pick("ทั้งหมด");
    expect(shown()).toHaveLength(cards.length);
  });

  it("says how to earn the first card when nothing is unlocked", async () => {
    const { pick, shown, host } = await mount();
    pick("ปลดล็อกแล้ว");
    expect(shown()).toEqual([]);
    expect(host.textContent).toContain("ยังไม่มีการ์ดที่ปลดล็อก");
  });

  it("links every locked card to the lesson of its own stage that opens it, an unlocked one nowhere", async () => {
    const { link } = await mount("CARD-FSM-SOS");
    expect(link("CARD-FSM-SOS")).toBeNull();
    for (const card of cards.filter(({ id }) => id !== "CARD-FSM-SOS")) {
      expect(link(card.id)?.textContent).toBe(`ไปด่าน Stage ${card.stageNumber} →`);
      const href = link(card.id)?.getAttribute("href");
      expect(lessons).toContainEqual({ cardId: card.id, trackId: href?.split("/")[3], stageNumber: card.stageNumber, href });
    }
  });

  it("keeps a shared card's link inside the track on show", async () => {
    const { pick, link } = await mount();
    for (const [label, track] of [["ภาษา C", "university-c"], ["ESP32 IoT", "iot"]] as const) {
      pick(label);
      expect(link("CARD-OP-BITMASK")?.getAttribute("href")).toContain(`/c-cpp/${track}/stage-02-`);
    }
  });

  it("links every card of the lab track to its own lesson, whatever stage opens it there (DR-W18-001)", async () => {
    const { pick, shown, link } = await mount();
    pick("แล็บ ม.น. 303203");
    expect(shown()).toEqual(of("nu-303203"));
    expect(shown()).toHaveLength(14);
    for (const id of shown()) {
      const lesson = lessons.find((l) => l.cardId === id && l.trackId === "nu-303203");
      expect(lesson, id).toBeDefined();
      expect(link(id)?.getAttribute("href")).toBe(lesson?.href);
      expect(link(id)?.textContent).toBe(`ไปด่าน Stage ${lesson?.stageNumber} →`);
    }
  });
});
