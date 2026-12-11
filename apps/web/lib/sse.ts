/** One server-sent event of /api/ai/tutor. */
export interface SseEvent {
  event: string;
  data: unknown;
}

/** Reads an SSE body event by event; frames may split anywhere, even inside a UTF-8 character. */
export async function* readSse(body: ReadableStream<Uint8Array>): AsyncGenerator<SseEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    let end = buffer.indexOf("\n\n");
    while (end >= 0) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const event = /^event: (.*)$/m.exec(block)?.[1] ?? "message";
      const data = block
        .split("\n")
        .filter((line) => line.startsWith("data: "))
        .map((line) => line.slice(6))
        .join("\n");
      if (data) yield { event, data: JSON.parse(data) };
      end = buffer.indexOf("\n\n");
    }
    if (done) return;
  }
}
