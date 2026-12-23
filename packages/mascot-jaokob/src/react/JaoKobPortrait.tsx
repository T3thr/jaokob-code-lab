import type { CSSProperties } from "react";
import { type Facing, type MascotState, resolveSprite } from "../state-machine.ts";
import { LOTUS_URL, SPRITE_VARIANTS } from "./assets.ts";

export interface JaoKobPortraitProps {
  /** The pose follows the mascot state (STATE_POSE). */
  state?: MascotState;
  /** Requested facing. A pose without that file keeps the side it was drawn facing. */
  facing?: Facing;
  /** Intrinsic width and height in px; a class may resize it. */
  size: number;
  /** The width(s) a class really draws, as an img sizes list; the default is `size`. */
  sizes?: string;
  /** Empty by default: next to text that already names เจ้ากบ the picture is decorative. */
  alt?: string;
  className?: string;
}

/**
 * One JaoKob v2 sprite, as the dock draws it. mirrorAllowed is false, so this never flips the
 * image; --jaokob-eye-anchor (eye line, fraction of height) lets CSS crop or align to the eyes.
 */
export function JaoKobPortrait({
  state = "idle",
  facing = "left",
  size,
  sizes = `${size}px`,
  alt = "",
  className,
}: JaoKobPortraitProps) {
  const sprite = resolveSprite(state, facing);
  const url = SPRITE_VARIANTS[sprite.file];
  return (
    <img
      // src is the 2x render for browsers without srcSet; the rest pick from srcSet by pixel density.
      src={url[size <= 128 ? 256 : size <= 256 ? 512 : 1024]}
      srcSet={`${url[256]} 256w, ${url[512]} 512w, ${url[1024]} 1024w`}
      sizes={sizes}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      className={className}
      data-facing={sprite.facing}
      style={{ "--jaokob-eye-anchor": sprite.eyeAnchorFromTop } as CSSProperties}
    />
  );
}

/** The lotus-pond mark that signs JaoKob's lines (DESIGN_SYSTEM.md §1, Moment 2). Decorative. */
export function JaoKobLotusMark({ size = 16, className }: { size?: number; className?: string }) {
  return <img src={LOTUS_URL} alt="" width={size} height={size} className={className} />;
}
