"use client";

import type { RunResult } from "@cp/code-runner";
import { use, useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { type CheckOutcome, profileOf } from "@/lib/checks";
import { SANDBOX_PARAM } from "@/lib/sandbox";
import { DepthContext } from "./depth";
import type { TryRequest } from "./TryCode";
import type { ClientLesson } from "./types";
import { WorkbenchBench } from "./WorkbenchBench";
import { MAIN, SANDBOX, TAB_CLASS, tabAfter, type Task, tasksOf } from "./workbench-tasks";

export interface WorkbenchProps {
  lessonKey: string;
  lesson: ClientLesson;
  starterCode: string;
  /** The code of the tab on screen: every edit, and the whole text when another tab comes up. */
  onCodeChange: (code: string) => void;
  /** Another tab came up, with the last result it holds. */
  onShow?: (result: RunResult | null) => void;
  /** A run on the tab on screen; `benchTier` is null when it ran without a board. */
  onResult: (result: RunResult, benchTier: 1 | 2 | 3 | null) => void;
  /** The lesson's own checks; exercises and the Sandbox never report here, so they earn nothing. */
  onChecked: (outcomes: CheckOutcome[]) => void;
  /** Codex entries a clean run of the lesson or an exercise has just unlocked; the Sandbox unlocks none. */
  onUnlock?: (ids: string[]) => void;
  /** The learner moved through the memory trace of a run. */
  onInspect?: () => void;
  /** A GPIO the tutor asked to inspect; the nonce repeats a request for the same pin. */
  focusPin: { gpio: number; nonce: number } | null;
  /** A <TryCode /> the learner pressed in the lesson; each press is a new object. */
  tryRequest?: TryRequest | null;
}

/** The lesson's lab, its exercises and the free Sandbox, a tab each. A new lesson starts from fresh tabs. */
export function Workbench(props: WorkbenchProps) {
  return <TabbedBench key={props.lessonKey} {...props} />;
}

function TabbedBench(props: WorkbenchProps) {
  const { lesson, focusPin, tryRequest = null } = props;
  const tier = use(DepthContext);
  const [activeId, setActiveId] = useState(MAIN);
  /** Tabs opened once stay mounted, so a run, its result and the board session outlive a look elsewhere. */
  const [opened, setOpened] = useState<readonly string[]>([MAIN]);
  /** An exercise the lesson text sent the learner to shows even above the chosen depth. */
  const [asked, setAsked] = useState<string>();
  const [preload, setPreload] = useState<TryRequest | null>(null);
  const [pin, setPin] = useState<{ tab: string; at: WorkbenchProps["focusPin"] } | null>(null);
  const sandboxMode = useRef(profileOf(lesson));
  const handled = useRef({ focusPin, tryRequest });
  const section = useRef<HTMLElement>(null);
  const baseId = useId();

  const all = tasksOf(lesson, props.starterCode);
  const tasks = all.filter((task) => (task.minTier ?? 1) <= tier || task.id === asked);
  const active = tasks.some((task) => task.id === activeId) ? activeId : MAIN;
  const tabId = (id: string) => `${baseId}-task-${id}`;

  function select(id: string) {
    setActiveId(id);
    setOpened((ids) => (ids.includes(id) ? ids : [...ids, id]));
  }

  /** The strip scrolls sideways: the picked tab must not stay clipped, or under the fade beside the Sandbox. */
  function reveal(id: string) {
    document.getElementById(tabId(id))?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }

  /** Brings a tab up for a request from elsewhere on the site, with the bench in view and the focus on the tab. */
  function bringUp(id: string) {
    select(id);
    requestAnimationFrame(() => {
      section.current?.scrollIntoView({ block: "start" });
      document.getElementById(tabId(id))?.focus({ preventScroll: true });
      reveal(id);
    });
  }

  const openSandbox = useEffectEvent(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(SANDBOX_PARAM)) return;
    bringUp(SANDBOX);
    url.searchParams.delete(SANDBOX_PARAM);
    window.history.replaceState(window.history.state, "", url);
  });
  useEffect(() => openSandbox(), []);

  const openRequests = useEffectEvent(() => {
    if (focusPin && focusPin !== handled.current.focusPin) {
      const onBoard = active !== SANDBOX || sandboxMode.current === "arduino-esp32";
      const tab = onBoard ? active : MAIN;
      select(tab);
      if (tab !== active) reveal(tab);
      setPin({ tab, at: focusPin });
    }
    if (tryRequest && tryRequest !== handled.current.tryRequest) {
      const exercise = lesson.exercises.find(({ id }) => id === tryRequest.exerciseId);
      if (exercise) setAsked(exercise.id);
      else setPreload(tryRequest);
      bringUp(exercise?.id ?? SANDBOX);
    }
    handled.current = { focusPin, tryRequest };
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: each request is a new object, handled once
  useEffect(() => openRequests(), [focusPin, tryRequest]);

  const tab = (task: Task, index: number) => (
    <button
      key={task.id}
      id={tabId(task.id)}
      type="button"
      role="tab"
      title={task.titleTh}
      aria-selected={active === task.id}
      aria-controls={`${tabId(task.id)}-panel`}
      tabIndex={active === task.id ? 0 : -1}
      onClick={() => {
        select(task.id);
        reveal(task.id);
      }}
      onKeyDown={(event) => {
        const next = tabAfter(event, tasks, index);
        if (!next) return;
        select(next.id);
        document.getElementById(tabId(next.id))?.focus({ preventScroll: true });
        reveal(next.id);
      }}
      className={TAB_CLASS}
    >
      {task.label}
    </button>
  );
  const last = tasks.length - 1;

  return (
    <section ref={section} id="workbench" aria-labelledby={`${baseId}-title`} className="grid min-w-0 scroll-mt-4 grid-cols-1 gap-3">
      <header className="flex flex-wrap items-center gap-x-3 border-b border-hairline">
        <h2 id={`${baseId}-title`} className="text-lg font-medium">
          โต๊ะทดลอง
        </h2>
        <div
          role="tablist"
          aria-label="แท็บงานบนโต๊ะทดลอง"
          className={`flex min-w-0 flex-1 ${last > 1 ? "basis-full @xl:basis-60" : "basis-60"}`}
        >
          <div
            role="presentation"
            className={`flex min-w-0 flex-1 overflow-x-auto ${last > 1 ? "mask-r-from-[calc(100%-1.5rem)] scroll-pr-6 pr-6" : ""}`}
          >
            {tasks.slice(0, last).map(tab)}
          </div>
          {tasks.slice(last).map((task) => tab(task, last))}
        </div>
      </header>
      {tasks.map((task) => (
        <div
          key={task.id}
          role="tabpanel"
          id={`${tabId(task.id)}-panel`}
          aria-labelledby={tabId(task.id)}
          hidden={active !== task.id}
          className="min-w-0"
        >
          {opened.includes(task.id) && (
            <WorkbenchBench
              {...props}
              stageNumber={lesson.stageNumber}
              trackId={lesson.trackId}
              task={task}
              active={active === task.id}
              focusPin={pin?.tab === task.id ? pin.at : null}
              preload={task.id === SANDBOX ? preload : null}
              onMode={(mode) => {
                if (task.id === SANDBOX) sandboxMode.current = mode;
              }}
            />
          )}
        </div>
      ))}
    </section>
  );
}
