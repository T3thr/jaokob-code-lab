"use client";

import { type ComponentType, createContext, type ReactNode, useContext } from "react";
import type { ClientLesson } from "../types";
import { AdcPwmI2c } from "./AdcPwmI2c";
import { BitsAndAscii } from "./BitsAndAscii";
import { BitsAndOhms } from "./BitsAndOhms";
import { BitwiseLeds } from "./BitwiseLeds";
import { BranchPath } from "./BranchPath";
import { CallStack } from "./CallStack";
import { FsmTimeline } from "./FsmTimeline";
import { IsrLatency } from "./IsrLatency";
import { L298nHbridge } from "./L298nHbridge";
import { MultifileLinker } from "./MultifileLinker";
import { ProtocolFrame } from "./ProtocolFrame";
import { StackHeap } from "./StackHeap";
import { StdinBuffer } from "./StdinBuffer";

export type VisualizerKind = ClientLesson["layers"]["mentalModel"]["visualizerKind"];

/** Exhaustive by type: a new kind in the curriculum schema fails the typecheck until it has a widget. */
const EXPLORABLES: Record<VisualizerKind, ComponentType> = {
  "bits-and-ascii": BitsAndAscii,
  "stdin-buffer": StdinBuffer,
  "branch-path": BranchPath,
  "call-stack": CallStack,
  "multifile-linker": MultifileLinker,
  "bits-and-ohms": BitsAndOhms,
  "stack-heap": StackHeap,
  "bitwise-leds": BitwiseLeds,
  "fsm-timeline": FsmTimeline,
  "isr-latency": IsrLatency,
  "l298n-hbridge": L298nHbridge,
  "adc-pwm-i2c": AdcPwmI2c,
  "protocol-frame": ProtocolFrame,
};

/** The interactive mental model a lesson names in layers.mentalModel.visualizerKind. */
export function MentalModelExplorer({ kind }: { kind: VisualizerKind }) {
  const Explorable = EXPLORABLES[kind];
  return <Explorable />;
}

/** The Studio's explorable, handed down to wherever the lesson body places <MentalModelSlot />. */
export const MentalModelContext = createContext<ReactNode>(null);

/** Renders the explorable where the lesson places it, else under its mental-model heading, outside the prose styles. */
export function MentalModelSlot() {
  const explorer = useContext(MentalModelContext);
  return (
    explorer && (
      <div data-slot="mental-model" className="not-prose my-6">
        {explorer}
      </div>
    )
  );
}
