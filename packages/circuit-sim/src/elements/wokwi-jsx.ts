// React 19 reads custom-element tags from React.JSX; @wokwi/elements only ships the legacy global JSX typings.
import type { LCD1602Element } from "@wokwi/elements/dist/esm/lcd1602-element.js";
import type { LCD2004Element } from "@wokwi/elements/dist/esm/lcd2004-element.js";
import type { LEDElement } from "@wokwi/elements/dist/esm/led-element.js";
import type { PhotoresistorSensorElement } from "@wokwi/elements/dist/esm/photoresistor-sensor-element.js";
import type { PotentiometerElement } from "@wokwi/elements/dist/esm/potentiometer-element.js";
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
      "wokwi-potentiometer": WokwiProps<PotentiometerElement, "min" | "max" | "value">;
      "wokwi-photoresistor-sensor": WokwiProps<PhotoresistorSensorElement, "ledPower" | "ledDO">;
      "wokwi-lcd1602": WokwiProps<LCD1602Element, "text" | "backlight" | "pins">;
      "wokwi-lcd2004": WokwiProps<LCD2004Element, "text" | "backlight" | "pins">;
    }
  }
}
