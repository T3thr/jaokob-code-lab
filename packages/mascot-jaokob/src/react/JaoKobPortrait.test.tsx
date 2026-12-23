import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JAOKOB_ASSETS, type PortraitFile } from "../state-machine.ts";
import { LOTUS_URL, SPRITE_VARIANTS } from "./assets.ts";
import { JaoKobLotusMark, JaoKobPortrait, JaoKobTutorDock } from "./index.ts";

const src = (html: string) => [...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);

describe("<JaoKobPortrait /> (Batch 1.7.5 home hero)", () => {
  it("server-renders the idle left-facing sprite with its eye anchor and intrinsic size", () => {
    const html = renderToStaticMarkup(<JaoKobPortrait size={176} />);
    // React 19 adds a preload <link> ahead of the one <img>.
    expect(html.match(/<img /g)).toHaveLength(1);
    expect(html).toContain("childhood-neutral-left.webp");
    expect(html).not.toContain("adult-neutral");
    expect(html).toContain('data-facing="left"');
    expect(html).toContain("--jaokob-eye-anchor:0.22");
    expect(html).toContain('width="176"');
    expect(html).toContain('height="176"');
    expect(html).toContain('alt=""');
  });

  it("offers the 256, 512 and 1024 renders, with src at twice the drawn size (FR-P2-HRD-001)", () => {
    for (const [size, px] of [
      [56, "-256"],
      [128, "-256"],
      [129, "-512"],
      [176, "-512"],
      [256, "-512"],
      [257, ""],
    ] as const) {
      const html = renderToStaticMarkup(<JaoKobPortrait size={size} />);
      expect(src(html)[0]).toMatch(new RegExp(`/childhood-neutral-left${px}\\.webp$`));
      expect(html).toMatch(
        /srcSet="\S+-left-256\.webp 256w, \S+-left-512\.webp 512w, \S+-left\.webp 1024w"/,
      );
      expect(html).toContain(`sizes="${size}px"`);
    }
  });

  it("a class that draws another width passes its own sizes, and width stays intrinsic", () => {
    const html = renderToStaticMarkup(<JaoKobPortrait size={176} sizes="(min-resolution: 2.5dppx) 128px, 176px" />);
    expect(html).toContain('sizes="(min-resolution: 2.5dppx) 128px, 176px"');
    expect(html).toContain('width="176"');
  });

  it("maps every portrait to its own three files, as the verified lock names them", () => {
    for (const [file, urls] of Object.entries(SPRITE_VARIANTS)) {
      const { derivatives } = JAOKOB_ASSETS.files[file as PortraitFile];
      expect(Object.values(urls).map((url) => url.split("/").at(-1))).toEqual([
        derivatives[256].file,
        derivatives[512].file,
        file,
      ]);
    }
    expect(Object.keys(SPRITE_VARIANTS)).toHaveLength(7);
  });

  it("never mirrors: a left request for a pose with only -right draws -right as drawn", () => {
    for (const state of ["listening", "thinking", "playful-scold", "circuit-alert", "professor-mode"] as const) {
      const html = renderToStaticMarkup(<JaoKobPortrait state={state} facing="left" size={96} />);
      expect(html).toMatch(/(?:childhood-curious|adult-observant|adult-determined)-right\.webp/);
      expect(html).toContain('data-facing="right"');
      expect(html).not.toMatch(/scaleX|scale\(-1|rotateY|transform/);
    }
  });

  it("shares one asset URL with the dock, so SSR and every component point at the same file", () => {
    const portrait = src(renderToStaticMarkup(<JaoKobPortrait state="listening" size={56} />));
    const dock = src(renderToStaticMarkup(<JaoKobTutorDock
      lessonId="l"
      trackId="t"
      mascotState="listening"
      hintTier={0}
      facing="left"
      audioEnabled={false}
      reducedMotion={false}
      onRequestHint={() => {}}
      onStartProfessorDefense={() => {}}
      onSendMessage={async () => {}}
    />));
    expect(dock).toContain(portrait[0]);
    expect(renderToStaticMarkup(<JaoKobPortrait state="listening" size={56} />)).toBe(
      renderToStaticMarkup(<JaoKobPortrait state="listening" size={56} />),
    );
  });

  it("the lotus mark is the verified lotus-mark.svg, decorative", () => {
    const html = renderToStaticMarkup(<JaoKobLotusMark size={20} />);
    expect(src(html)[0]).toBe(LOTUS_URL);
    expect(html).toContain('alt=""');
    expect(html).toContain('width="20"');
  });

  it("reaches the asset files only through the shared static URL map", () => {
    const text = readFileSync(new URL("./JaoKobPortrait.tsx", import.meta.url), "utf8");
    expect(text).not.toMatch(/new URL\(/);
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
