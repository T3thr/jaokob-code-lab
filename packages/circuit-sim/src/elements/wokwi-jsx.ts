// React 19 reads custom-element tags from React.JSX; @wokwi/elements only ships the legacy global JSX typings.
import type { LEDElement } from "@wokwi/elements/dist/esm/led-element.js";
import type { PushbuttonElement } from "@wokwi/elements/dist/esm/pushbutton-element.js";
import type { ResistorElement } from "@wokwi/elements/dist/esm/resistor-element.js";
import type { HTMLAttributes, RefAttributes } from "react";

type WokwiProps<T extends HTMLElement, K extends keyof T> = Partial<Pick<T, K>> &
  HTMLAttributes<T> &
  RefAttributes<T>;

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "wokwi-led": WokwiProps<LEDElement, "value" | "color" | "lightColor" | "label" | "flip">;
      "wokwi-resistor": WokwiProps<ResistorElement, "value">;
      "wokwi-pushbutton": WokwiProps<PushbuttonElement, "color" | "pressed" | "label">;
    }
  }
}
