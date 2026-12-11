import type { PortraitFile } from "../state-machine.ts";

// Static URLs so every bundler copies the files and SSR and the client agree on one hashed path;
// the exhaustive Record fails typecheck on a missing pose.
export const SPRITE_URL: Record<PortraitFile, string> = {
  "adult-neutral-left.webp": new URL("../../assets/adult-neutral-left.webp", import.meta.url).href,
  "adult-neutral-right.webp": new URL("../../assets/adult-neutral-right.webp", import.meta.url)
    .href,
  "adult-observant-right.webp": new URL("../../assets/adult-observant-right.webp", import.meta.url)
    .href,
  "adult-determined-right.webp": new URL(
    "../../assets/adult-determined-right.webp",
    import.meta.url,
  ).href,
  "childhood-neutral-left.webp": new URL(
    "../../assets/childhood-neutral-left.webp",
    import.meta.url,
  ).href,
  "childhood-neutral-right.webp": new URL(
    "../../assets/childhood-neutral-right.webp",
    import.meta.url,
  ).href,
  "childhood-curious-right.webp": new URL(
    "../../assets/childhood-curious-right.webp",
    import.meta.url,
  ).href,
};
export const LOTUS_URL = new URL("../../assets/lotus-mark.svg", import.meta.url).href;
export const CLICK_URL = new URL("../../assets/decision-soft-click.mp3", import.meta.url).href;
