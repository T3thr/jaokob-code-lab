import type { CSSProperties } from "react";
import { type Facing, type MascotState, resolveSprite } from "../state-machine.ts";
import { LOTUS_URL, SPRITE_URL } from "./assets.ts";

export interface JaoKobPortraitProps {
  /** The pose follows the mascot state (STATE_POSE). */
  state?: MascotState;
  /** Requested facing. A pose without that file keeps the side it was drawn facing. */
  facing?: Facing;
  /** Intrinsic width and height in px; a class may resize it. */
  size: number;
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
  alt = "",
  className,
}: JaoKobPortraitProps) {
  const sprite = resolveSprite(state, facing);
  return (
    <img
      src={SPRITE_URL[sprite.file]}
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
