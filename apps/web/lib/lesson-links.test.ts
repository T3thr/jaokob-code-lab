import { describe, expect, it } from "vitest";
import { resolveContentLink } from "./lesson-links";

const LESSON = "c-cpp/tracks/iot/modules/stage-00-silicon-and-binary/lesson.mdx";
const HISTORY = "c-cpp/history/00-silicon-to-c.mdx";
const docs = (path: string) => (path.startsWith("curriculum/") ? `/docs/${path.replace(/\.md$/, "")}` : undefined);

describe("links inside lesson and history MDX", () => {
  it("maps lessons, stories and circuits to app routes", () => {
    expect(resolveContentLink(LESSON, "../stage-01-types-and-memory/lesson.mdx", docs)).toBe(
      "/learn/c-cpp/iot/stage-01-types-and-memory",
    );
    expect(resolveContentLink(LESSON, "../../../../history/00-silicon-to-c.mdx#ritchie", docs)).toBe(
      "/learn/c-cpp/history/00-silicon-to-c#ritchie",
    );
    expect(resolveContentLink(HISTORY, "../tracks/university-c/modules/stage-00-binary-ascii-stdio/lesson.mdx", docs)).toBe(
      "/learn/c-cpp/university-c/stage-00-binary-ascii-stdio",
    );
    expect(resolveContentLink(LESSON, "../../circuits/tier1-led-btn.diagram.json", docs)).toBe(
      "/api/circuits/c-cpp/iot/tier1-led-btn.diagram.json",
    );
    expect(resolveContentLink(LESSON, "../../circuits/notes.json", docs)).toBeNull();
  });

  it("maps an IC-Datasheet card file to its anchor in the deck", () => {
    expect(resolveContentLink(LESSON, "../../../../cards/CARD-OP-BITMASK.yaml", docs)).toBe("/cards#CARD-OP-BITMASK");
    expect(resolveContentLink(HISTORY, "../cards/CARD-MEM-ALIGNMENT-44B.yaml", docs)).toBe("/cards#CARD-MEM-ALIGNMENT-44B");
    for (const href of [
      "../../../../cards/card-op-bitmask.yaml",
      "../../../../cards/CARD-.yaml",
      "../../../../cards/CARD-OP_BITMASK.yaml",
      "../../../../cards/OP-BITMASK.yaml",
      "../../../../cards/nested/CARD-OP-BITMASK.yaml",
      "../../../../lexicon/CARD-OP-BITMASK.yaml",
      "../../../../../../cards/CARD-OP-BITMASK.yaml",
    ])
      expect(resolveContentLink(LESSON, href, docs), href).toBeNull();
  });

  it("links public docs and leaves private ones as text", () => {
    expect(resolveContentLink(HISTORY, "../../../../docs/curriculum/2026-12-04-cpp-iot-syllabus-ssot.md", docs)).toBe(
      "/docs/curriculum/2026-12-04-cpp-iot-syllabus-ssot",
    );
    expect(resolveContentLink(HISTORY, "../../../../docs/integration/sensor-network-hardware-map.md", docs)).toBeNull();
    expect(resolveContentLink(LESSON, "../../../../../../../etc/passwd", docs)).toBeNull();
  });

  it("resolves links inside a public docs page the same way", () => {
    const DOCS_INDEX = "../../docs/README.md";
    expect(resolveContentLink(DOCS_INDEX, "./curriculum/README.md#stages", docs)).toBe("/docs/curriculum/README#stages");
    // docs/sprints/ is .gitignore'd: a raw relative href would be a dead /sprints/README.md link.
    expect(resolveContentLink(DOCS_INDEX, "./sprints/README.md", docs)).toBeNull();
    expect(resolveContentLink(DOCS_INDEX, "../AGENTS.md", docs)).toBeNull();
  });

  it("keeps external links and in-page anchors", () => {
    expect(resolveContentLink(LESSON, "https://www.espressif.com", docs)).toBe("https://www.espressif.com");
    expect(resolveContentLink(LESSON, "#guided-lab", docs)).toBe("#guided-lab");
  });
});
