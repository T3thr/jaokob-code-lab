import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeTree, runScript } from "./helpers.mjs";

const SCRIPT = "tools/verify/verify-schema.mjs";
const LANG = "content/languages/c-cpp";

const LEDGER = `schema_version: "1.0.0"
updated_at: "2026-12-04T03:40:27+07:00"
allowed_states:
  - queued
  - analyzing
  - verified
  - ingested
  - superseded
items: []
`;
const CONTENT = {
  [`${LANG}/language.yaml`]: `schemaVersion: "1.0.0"\nid: c-cpp\nnameEn: C / C++\nnameTh: ภาษา C / C++\nrunnerAdapterId: cpp-tracer\ntrackIds: [university-c, iot]\n`,
  [`${LANG}/tracks/iot/track.yaml`]: `schemaVersion: "1.0.0"\nid: iot\nlanguageId: c-cpp\ntitleEn: ESP32 IoT\ntitleTh: ไอโอที ESP32\nworkbenchMode: code-and-circuit\nexecutionProfile: arduino-esp32\nmoduleIds: [stage-00-silicon-and-binary]\n`,
  [`${LANG}/lexicon/core-cpp.yaml`]: `schemaVersion: "1.0.0"\nlanguageId: c-cpp\nentries:\n  - id: binary\n    termEn: binary\n    partOfSpeech: noun\n    stageNumber: 0\n    ipa: /ˈbaɪ.nə.ri/\n    thaiPhonetic: ไบ-นะ-รี\n    literalRootTh: bi- สอง\n    csMeaningTh: เลขฐานสอง\n    historyNoteTh: ยุคทรานซิสเตอร์\n`,
  [`${LANG}/cards/CARD-OP-BITSHIFT.yaml`]: `schemaVersion: "1.0.0"\nid: CARD-OP-BITSHIFT\ntitleEn: Bit shift\ntitleTh: เลื่อนบิต\nstageNumber: 2\ntrackIds: [iot]\nevidenceTier: E3\nvisualKind: bit-diagram\nsummaryTh: 1 << i\nreview:\n  questionTh: 1 << 3 คือ?\n  answerTh: "8"\n`,
  [`${LANG}/tracks/iot/circuits/tier1-led-btn.diagram.json`]: JSON.stringify({
    version: 1,
    author: "fixture",
    editor: "wokwi",
    parts: [{ type: "wokwi-led", id: "led1", top: 0, left: 0, attrs: { color: "red" } }],
    connections: [["led1:A", "led1:C", "black", []]],
    dependencies: {},
  }),
  [`${LANG}/tracks/iot/modules/stage-00/lesson.mdx`]: "not validated by schema\n",
  [`${LANG}/tracks/iot/modules/stage-00/starter.ino`]: "void setup() {}\n",
};

/** Fixture repo with schemas already written by the real CLI (--write still validates, so its exit code varies). */
function repo(files = {}) {
  const root = makeTree({ "raw/INGESTION_LEDGER.yaml": LEDGER, ...CONTENT, ...files });
  expect(runScript(SCRIPT, ["--write", root]).out).toContain("schema");
  return root;
}

describe("verify-schema CLI", () => {
  it("writes 7 Draft 2020-12 schemas, then passes parity and validates ledger + content", () => {
    const root = repo();
    const { code, out } = runScript(SCRIPT, [root]);
    expect(out).toContain(
      "7 JSON Schemas (Draft 2020-12) in parity, ledger valid, 5 content files valid",
    );
    expect(code).toBe(0);
  });

  it("fails when a schema file drifts or an orphan schema file exists", () => {
    const root = repo();
    writeFileSync(join(root, "specs/schemas/lesson.schema.json"), "{}\n");
    writeFileSync(join(root, "specs/schemas/old.schema.json"), "{}\n");
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).toBe(1);
    expect(out).toContain("specs/schemas/lesson.schema.json: stale or missing");
    expect(out).toContain("specs/schemas/old.schema.json: no Zod schema exports it");
  });

  it("fails on an invalid or missing ingestion ledger", () => {
    const root = repo({
      "raw/INGESTION_LEDGER.yaml": LEDGER.replace(
        "items: []",
        "items:\n  - id: RAW-1\n    state: done\n",
      ),
    });
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).toBe(1);
    expect(out).toContain("raw/INGESTION_LEDGER.yaml: [ingestion-ledger] items.0.state");

    const empty = makeTree({});
    expect(runScript(SCRIPT, ["--write", empty]).out).toContain(
      "raw/INGESTION_LEDGER.yaml: missing",
    );
  });

  it("routes content files to their schema and reports file, schema and field", () => {
    const root = repo({
      [`${LANG}/lexicon/embedded-iot.yaml`]: CONTENT[`${LANG}/lexicon/core-cpp.yaml`].replace(
        "historyNoteTh",
        "audioAssetHash: ABC\n    historyNoteTh",
      ),
      [`${LANG}/tracks/iot/modules/stage-00/lesson.yaml`]: "schemaVersion: '1.0.0'\n",
      [`${LANG}/cards/broken.yaml`]: "id: [unclosed\n",
      [`${LANG}/tracks/iot/circuits/diagram.json`]: JSON.stringify({
        version: 1,
        author: "",
        editor: "wokwi",
        parts: [{ type: "wokwi-led", id: "led1" }],
        connections: [["esp:23", "led1:A", "green"]],
      }),
    });
    const { code, out } = runScript(SCRIPT, [root]);
    expect(code).toBe(1);
    expect(out).toContain(`${LANG}/lexicon/embedded-iot.yaml: [lexicon] entries.0.audioAssetHash`);
    expect(out).toContain(`${LANG}/tracks/iot/modules/stage-00/lesson.yaml: [lesson]`);
    expect(out).toContain(`${LANG}/cards/broken.yaml: cannot parse`);
    expect(out).toContain(
      `${LANG}/tracks/iot/circuits/diagram.json: [circuit] connections.0.0: endpoint "esp:23" references undeclared part "esp"`,
    );
    expect(out).not.toContain("lesson.mdx");
  });
});
