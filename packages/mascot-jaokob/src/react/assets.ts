import type { PortraitFile } from "../state-machine.ts";

// Static URLs (1024 px masters) so every bundler copies the files and SSR and the client agree on one hashed path;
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
/** 256, 512 and 1024 px renders of each pose, for srcSet; static URLs for the same reason. */
export const SPRITE_VARIANTS: Record<PortraitFile, { 256: string; 512: string; 1024: string }> = {
  "adult-neutral-left.webp": {
    256: new URL("../../assets/adult-neutral-left-256.webp", import.meta.url).href,
    512: new URL("../../assets/adult-neutral-left-512.webp", import.meta.url).href,
    1024: SPRITE_URL["adult-neutral-left.webp"],
  },
  "adult-neutral-right.webp": {
    256: new URL("../../assets/adult-neutral-right-256.webp", import.meta.url).href,
    512: new URL("../../assets/adult-neutral-right-512.webp", import.meta.url).href,
    1024: SPRITE_URL["adult-neutral-right.webp"],
  },
  "adult-observant-right.webp": {
    256: new URL("../../assets/adult-observant-right-256.webp", import.meta.url).href,
    512: new URL("../../assets/adult-observant-right-512.webp", import.meta.url).href,
    1024: SPRITE_URL["adult-observant-right.webp"],
  },
  "adult-determined-right.webp": {
    256: new URL("../../assets/adult-determined-right-256.webp", import.meta.url).href,
    512: new URL("../../assets/adult-determined-right-512.webp", import.meta.url).href,
    1024: SPRITE_URL["adult-determined-right.webp"],
  },
  "childhood-neutral-left.webp": {
    256: new URL("../../assets/childhood-neutral-left-256.webp", import.meta.url).href,
    512: new URL("../../assets/childhood-neutral-left-512.webp", import.meta.url).href,
    1024: SPRITE_URL["childhood-neutral-left.webp"],
  },
  "childhood-neutral-right.webp": {
    256: new URL("../../assets/childhood-neutral-right-256.webp", import.meta.url).href,
    512: new URL("../../assets/childhood-neutral-right-512.webp", import.meta.url).href,
    1024: SPRITE_URL["childhood-neutral-right.webp"],
  },
  "childhood-curious-right.webp": {
    256: new URL("../../assets/childhood-curious-right-256.webp", import.meta.url).href,
    512: new URL("../../assets/childhood-curious-right-512.webp", import.meta.url).href,
    1024: SPRITE_URL["childhood-curious-right.webp"],
  },
};
export const LOTUS_URL = new URL("../../assets/lotus-mark.svg", import.meta.url).href;
export const CLICK_URL = new URL("../../assets/decision-soft-click.mp3", import.meta.url).href;
