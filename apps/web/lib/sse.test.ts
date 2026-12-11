import { describe, expect, it } from "vitest";
import { readSse } from "./sse";

/** A body that delivers its bytes in the given chunk sizes. */
function body(text: string, sizes: number[]) {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      let at = 0;
      for (const size of sizes) {
        controller.enqueue(bytes.slice(at, at + size));
        at += size;
      }
      if (at < bytes.length) controller.enqueue(bytes.slice(at));
      controller.close();
    },
  });
}

const STREAM =
  'event: meta\ndata: {"mascot_state":"explaining"}\n\n' +
  'event: delta\ndata: {"text":"กระแสไฟ"}\n\n' +
  'event: done\ndata: {"follow_up_question_th":"ขาไหน?"}\n\n';

describe("readSse", () => {
  it("parses meta, delta and done in order", async () => {
    const events = [];
    for await (const e of readSse(body(STREAM, []))) events.push(e);
    expect(events).toEqual([
      { event: "meta", data: { mascot_state: "explaining" } },
      { event: "delta", data: { text: "กระแสไฟ" } },
      { event: "done", data: { follow_up_question_th: "ขาไหน?" } },
    ]);
  });

  it("survives frames split mid-event and mid-character", async () => {
    const all = [];
    for await (const e of readSse(body(STREAM, [5, 40, 1, 1, 1, 7]))) all.push(e);
    expect(all.map((e) => e.event)).toEqual(["meta", "delta", "done"]);
    expect(all[1]?.data).toEqual({ text: "กระแสไฟ" });
  });

  it("throws on a corrupt data line instead of inventing a reply", async () => {
    const read = async () => {
      for await (const _ of readSse(body("event: meta\ndata: {oops\n\n", []))) {
        // drain
      }
    };
    await expect(read()).rejects.toThrow();
  });
});
