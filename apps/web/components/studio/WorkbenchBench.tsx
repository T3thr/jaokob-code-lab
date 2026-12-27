"use client";

import { BENCH_TIER2_ANALOG } from "@cp/circuit-sim";
import { type InputReply, type RunRequest, type RunResult, runInteractive } from "@cp/code-runner";
import { type BlynkInput, parseBenchScenario } from "@cp/curriculum-schema";
import { startTransition, use, useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { type CheckOutcome, type ExecutionProfile, runChecks } from "@/lib/checks";
import { codexUnlocks } from "@/lib/codex";
import { learnerStore } from "@/lib/db";
import { scaffoldingBand } from "@/lib/error-doctor";
import { browserRunner, clangRunner } from "@/lib/runner";
import { SANDBOX_STARTER } from "@/lib/sandbox";
import { DepthContext } from "./depth";
import type { Echo } from "./LiveTerminal";
import type { TryRequest } from "./TryCode";
import type { WorkbenchProps } from "./Workbench";
import { WorkbenchEditorPane } from "./WorkbenchEditorPane";
import { WorkbenchResults } from "./WorkbenchResults";
import {
  buildBenchRunRequest,
  CIRCUIT_TABS,
  codeSlot,
  type Engine,
  type Env,
  type InputMode,
  loadingText,
  MAIN,
  MEMORY_TABS,
  percentOf,
  sameFiles,
  SANDBOX,
  type SavedCode,
  STOP,
  type Task,
} from "./workbench-tasks";

export interface BenchProps extends Omit<WorkbenchProps, "lesson" | "starterCode" | "tryRequest"> {
  stageNumber: number;
  trackId: string;
  task: Task;
  active: boolean;
  /** Code from the lesson text to put in the editor, once. */
  preload: TryRequest | null;
  onMode: (mode: ExecutionProfile) => void;
}

/**
 * Adaptive single-task bench: code-and-memory shows stdin/stdout + memory trace;
 * code-and-circuit shows the Virtual ESP32 Bench, bitwise trace, Serial monitor and USB board.
 */
export function WorkbenchBench(props: BenchProps) {
  const { task, lessonKey, active, preload } = props;
  const tier = use(DepthContext);
  const [env, showEnv] = useState<Env>({ mode: task.mode, nuCompat: task.nuLab });
  const envNow = useRef(env);
  const { nuCompat } = env;
  const circuit = env.mode === "arduino-esp32";
  const sandbox = task.id === SANDBOX;
  const starter = sandbox ? SANDBOX_STARTER[env.mode] : task.starterCode;
  const checks = task.checks.filter((check) => (check.minTier ?? 1) <= tier);
  const tabs = (circuit ? CIRCUIT_TABS : MEMORY_TABS).flatMap((t) =>
    t.id !== "checks" || checks.length ? [t] : circuit ? [{ ...t, label: "Serial" }] : [],
  );
  const [pickedTab, setTab] = useState("");
  const tab = tabs.some(({ id }) => id === pickedTab) ? pickedTab : tabs[0]?.id;
  const [doc, setDoc] = useState<{ code: string; stdin: string; revision: number } | null>(null);
  const [kept, setKept] = useState<SavedCode | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [outcomes, setOutcomes] = useState<CheckOutcome[] | null>(null);
  const [busy, setBusy] = useState<"run" | "checks" | null>(null);
  const [buttonHeld, setButtonHeld] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [engine, setEngine] = useState<Engine>("tracer");
  const [resultEngine, setResultEngine] = useState<Engine>("tracer");
  const [loading, setLoading] = useState<{ percent: number | null } | null>(null);
  const [inputMode, setInputMode] = useState<InputMode>("batch");
  const live = !circuit && engine === "tracer" && inputMode === "live";
  const [echoes, setEchoes] = useState<readonly Echo[]>([]);
  const [waiting, setWaiting] = useState<RunResult["inputRequest"] | null>(null);
  const answer = useRef<(reply: InputReply) => void>(() => {});
  const inFlight = useRef<AbortController | null>(null);
  const code = useRef("");
  const stdin = useRef("");
  const filesRef = useRef<Record<string, string>>({});
  const mainFileName = circuit ? "sketch.ino" : "main.c";
  const [activeFile, setActiveFile] = useState(mainFileName);
  const [fileNames, setFileNames] = useState<string[]>([]);
  const [filesState, setFilesState] = useState<Record<string, string> | undefined>(undefined);
  const syncFiles = (next: Record<string, string>) => {
    filesRef.current = next;
    const names = Object.keys(next).sort();
    setFileNames(names);
    setFilesState(names.length > 0 ? { ...next } : undefined);
  };
  const currentFiles = () => (Object.keys(filesRef.current).length > 0 ? { ...filesRef.current } : undefined);
  const save = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dirty = useRef(false);
  const pendingHeld = useRef<boolean | null>(null);
  const pendingAnalog = useRef<Readonly<Record<number, number>> | null>(null);
  const pendingBlynk = useRef<BlynkInput[] | null>(null);
  const panels = useRef<HTMLDivElement>(null);
  const runButton = useRef<HTMLButtonElement>(null);
  const activeNow = useRef(active);
  const preloaded = useRef<TryRequest | null>(null);
  const baseId = useId();
  const firstCheck = task.checks[0];
  const scenario = circuit && firstCheck ? parseBenchScenario(firstCheck.id) : undefined;
  const { benchTier } = task;
  const [analog, setAnalog] = useState<Readonly<Record<number, number>>>({ ...BENCH_TIER2_ANALOG, ...scenario?.analogLevels });
  const [blynkInputs, setBlynkInputs] = useState<BlynkInput[]>(() => [...(task.blynkInputs ?? [])]);
  const [stepLine, setStepLine] = useState<number | null>(null);
  const tracedCode = useRef<string | null>(null);
  const credited = useRef<string | null>(null);
  const [text, setText] = useState("");
  const trace = useState<number | null>(null);
  const [traceStep, setTraceStep] = trace;

  function setEnv(next: Env) {
    envNow.current = next;
    showEnv(next);
    props.onMode(next.mode);
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: load once per tab, later prop changes must not reset the editor
  useEffect(() => {
    let mounted = true;
    void Promise.all([codeSlot(lessonKey, task.id).load(), codeSlot(lessonKey, task.id, true).load()]).then(([draft, earlier]) => {
      if (!mounted) return;
      if (draft?.mode) setEnv({ mode: draft.mode, nuCompat: draft.compatMode === "nu-303203" });
      if (earlier?.code || earlier?.files) setKept(earlier);
      code.current = draft?.code ?? starter;
      stdin.current = draft?.stdin ?? task.starterStdin;
      syncFiles({ ...(task.starterFiles ?? {}), ...(draft?.files ?? {}) });
      setActiveFile(envNow.current.mode === "arduino-esp32" ? "sketch.ino" : "main.c");
      setText(code.current);
      setDoc({ code: code.current, stdin: stdin.current, revision: 0 });
    });
    window.addEventListener("pagehide", flush);
    return () => {
      mounted = false;
      window.removeEventListener("pagehide", flush);
      flush();
      cancel();
    };
  }, []);

  const show = useEffectEvent(() => {
    props.onCodeChange(code.current);
    props.onShow?.(result);
  });
  const ready = doc !== null;
  useEffect(() => {
    activeNow.current = active;
    if (active && ready) show();
  }, [active, ready]);

  const load = useEffectEvent((request: TryRequest) => {
    if (preloaded.current === request || !request.code) return;
    preloaded.current = request;
    swapCode({ code: request.code, stdin: stdin.current, mode: task.mode });
  });
  useEffect(() => {
    if (ready && preload) load(preload);
  }, [ready, preload]);

  function cancel() {
    pendingHeld.current = null;
    pendingAnalog.current = null;
    pendingBlynk.current = null;
    inFlight.current?.abort();
  }

  function swapCode(next: SavedCode, restoring = false) {
    const filesChanged =
      !sameFiles(filesRef.current, task.starterFiles) && !sameFiles(filesRef.current, next.files);
    const own =
      (code.current.trim() !== "" && code.current !== starter && code.current !== next.code) ||
      filesChanged;
    if (own || restoring) {
      const old = {
        code: own ? code.current : "",
        stdin: stdin.current,
        ...(currentFiles() && { files: currentFiles() }),
      };
      const { mode, nuCompat: compat } = envNow.current;
      setKept(own ? { ...old, ...(sandbox && { mode, compatMode: compat ? "nu-303203" : "strict" }) } : null);
      void codeSlot(lessonKey, task.id, true).save(old.code, old.stdin, envNow.current, old.files);
    }
    cancel();
    if (next.mode && next.mode !== envNow.current.mode) changeMode(next.mode);
    if (next.compatMode) setEnv({ ...envNow.current, nuCompat: next.compatMode === "nu-303203" });
    code.current = next.code;
    if (next.files) syncFiles({ ...next.files });
    setActiveFile(envNow.current.mode === "arduino-esp32" ? "sketch.ino" : "main.c");
    setText(next.code);
    setDoc({ code: next.code, stdin: stdin.current, revision: (doc?.revision ?? 0) + 1 });
    setStepLine(null);
    if (activeNow.current) props.onCodeChange(next.code);
    dirty.current = true;
    flush();
  }

  function changeMode(mode: ExecutionProfile) {
    setEnv({ ...envNow.current, mode });
    setResult(null);
    setEchoes([]);
    setTraceStep(null);
    setStepLine(null);
    setTab("");
    if (activeNow.current) props.onShow?.(null);
  }

  function chooseMode(mode: ExecutionProfile) {
    const untouched = code.current === starter || code.current.trim() === "";
    changeMode(mode);
    if (untouched) return swapCode({ code: SANDBOX_STARTER[mode], stdin: stdin.current });
    dirty.current = true;
    flush();
  }

  function flush() {
    clearTimeout(save.current);
    if (!dirty.current) return;
    dirty.current = false;
    void codeSlot(lessonKey, task.id).save(code.current, stdin.current, envNow.current, currentFiles());
  }

  const persist = () => {
    dirty.current = true;
    clearTimeout(save.current);
    save.current = setTimeout(flush, 400);
  };

  function drainInputs(usedHeld: boolean, usedAnalog: typeof analog, usedBlynk: BlynkInput[]) {
    const held = pendingHeld.current;
    const levels = pendingAnalog.current;
    const blynk = pendingBlynk.current;
    if (held === null && levels === null && blynk === null) return;
    pendingHeld.current = null;
    pendingAnalog.current = null;
    pendingBlynk.current = null;
    void run(held ?? usedHeld, levels ?? usedAnalog, blynk ?? usedBlynk);
  }

  function changeAnalog(gpio: number, raw: number) {
    const levels = { ...(pendingAnalog.current ?? analog), [gpio]: raw };
    setAnalog(levels);
    if (busy) pendingAnalog.current = levels;
    else if (!result?.diagnostics.some((d) => d.severity === "error")) void run(buttonHeld, levels, blynkInputs);
  }

  function changeBlynk(next: BlynkInput[]) {
    setBlynkInputs(next);
    if (busy) pendingBlynk.current = next;
    else if (!result?.diagnostics.some((d) => d.severity === "error")) void run(buttonHeld, analog, next);
  }

  useEffect(() => {
    if (!props.focusPin || envNow.current.mode !== "arduino-esp32") return;
    setTab("bench");
    setAnnounce(`ตรวจขา GPIO ${props.focusPin.gpio} บนโต๊ะทดลอง`);
    requestAnimationFrame(() => {
      panels.current?.scrollIntoView({ block: "start" });
      panels.current?.focus();
    });
  }, [props.focusPin]);

  const markStep = (line: number | null) =>
    setStepLine(code.current === tracedCode.current ? line : null);

  function begin() {
    const controller = new AbortController();
    inFlight.current = controller;
    return { signal: controller.signal, current: () => !controller.signal.aborted };
  }

  function present(next: RunResult | null, sourceCode: string) {
    tracedCode.current = sourceCode;
    setResult(next);
    setTraceStep(null);
  }

  async function run(changed?: boolean, levels = analog, blynk = blynkInputs) {
    if (busy) return;
    const held = changed ?? buttonHeld;
    setBusy("run");
    setStepLine(null);
    setEchoes([]);
    const { signal, current } = begin();
    const used: Engine = !circuit && engine === "clang" ? "clang" : "tracer";
    const request: RunRequest = buildBenchRunRequest({
      circuit, code: code.current, stdin: stdin.current, live, nuCompat,
      strictWarnings: !circuit && used === "clang" && scaffoldingBand(props.stageNumber, props.trackId, tier) === "production",
      files: currentFiles(), benchTier, scenario, held, analog: levels, blynk, httpRequests: task.httpRequests,
    });
    const runner =
      used === "clang"
        ? clangRunner((done, total) => {
            if (!current()) return;
            const percent = percentOf(done, total);
            setLoading({ percent });
            setAnnounce(loadingText(percent));
          })
        : browserRunner();
    const ask = (partial: RunResult) =>
      new Promise<InputReply>((resolve) => {
        present(partial, request.sourceCode);
        setWaiting(partial.inputRequest);
        answer.current = (reply) => {
          setWaiting(null);
          if (partial.inputRequest?.kind === "line")
            setEchoes((lines) => [...lines, { at: partial.stdout.length, text: reply.text }]);
          resolve(reply);
        };
      });
    if (live) {
      setTab("console");
      present(null, request.sourceCode);
      setResultEngine(used);
    }
    const next = live ? await runInteractive(runner, request, ask, signal) : await runner.run(request, signal);
    setLoading(null);
    setWaiting(null);
    setBusy(null);
    if (!current()) {
      if (signal.reason === STOP) present(next, request.sourceCode);
      return;
    }
    present(next, request.sourceCode);
    setResultEngine(used);
    if (activeNow.current) props.onResult(next, circuit ? benchTier : null);
    setAnnounce(
      next.diagnostics.some((d) => d.severity === "error")
        ? "รันไม่สำเร็จ ดูข้อความจากตัวแปลภาษา"
        : `รันเสร็จ ${next.steps.length} ขั้น`,
    );
    if (!sandbox && !(changed !== undefined && credited.current === request.sourceCode)) void credit(request, next);
    drainInputs(held, levels, blynk);
  }

  async function credit({ sourceCode, executionProfile, compatMode = "strict", files }: RunRequest, next: RunResult) {
    if (next.diagnostics.some((d) => d.severity === "error")) return;
    credited.current = sourceCode;
    const unlocked = await learnerStore().recordCodexUnlocks(
      codexUnlocks(sourceCode, executionProfile, compatMode, lessonKey, files),
    );
    if (unlocked.length) props.onUnlock?.(unlocked);
  }

  async function check() {
    if (busy) return;
    setBusy("checks");
    const { signal, current } = begin();
    const compat = task.nuLab || (task.id !== MAIN && nuCompat);
    const { outcomes: next } = await runChecks(
      browserRunner(),
      {
        workbenchMode: circuit ? "code-and-circuit" : "code-and-memory",
        layers: { guidedLab: { deterministicChecks: checks } },
      },
      code.current,
      signal,
      compat ? "nu-303203" : undefined,
      currentFiles(),
    );
    setBusy(null);
    if (!current()) return;
    setOutcomes(next);
    setTab("checks");
    if (task.id === MAIN) props.onChecked(next);
    setAnnounce(`ผ่าน ${next.filter((o) => o.passed).length} จาก ${next.length} กรณี`);
    drainInputs(buttonHeld, analog, blynkInputs);
  }

  const verdict =
    outcomes && checks.every(({ id }) => outcomes.some((o) => o.id === id))
      ? outcomes.filter((o) => checks.some(({ id }) => id === o.id))
      : null;

  const swap = (next: SavedCode, restoring = false) => {
    swapCode(next, restoring);
    setAnnounce(restoring ? "เอาโค้ดเดิมกลับมาแล้ว" : "เปลี่ยนโค้ดในช่องแล้ว");
  };

  const codeWithoutComments = text.replace(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    (match) => (match[0] === "/" ? "" : match),
  );
  const hasBlynk =
    blynkInputs.length > 0 ||
    (result?.networkEvents?.some((e) => e.protocol === "blynk") ?? false) ||
    /#include\s*<Blynk|\bBLYNK_WRITE\b|\bBlynk\./.test(codeWithoutComments);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 @5xl:grid-cols-2 @5xl:grid-rows-[auto_auto_auto_auto_auto_1fr] @5xl:gap-x-6">
      <WorkbenchEditorPane
        baseId={baseId}
        stageNumber={props.stageNumber}
        trackId={props.trackId}
        task={task}
        tier={tier}
        sandbox={sandbox}
        circuit={circuit}
        env={env}
        busy={busy}
        engine={engine}
        resultEngine={resultEngine}
        result={result}
        loading={loading}
        doc={doc}
        fileNames={fileNames}
        mainFileName={mainFileName}
        activeFile={activeFile}
        onActiveFileChange={setActiveFile}
        codeRef={code}
        filesRef={filesRef}
        onEditorChange={(isMainFile, value) => {
          if (isMainFile) {
            code.current = value;
            startTransition(() => setText(value));
            setStepLine(null);
            if (active) props.onCodeChange(value);
          } else {
            const nextFiles = { ...filesRef.current, [activeFile]: value };
            filesRef.current = nextFiles;
            startTransition(() => setFilesState(nextFiles));
            setStepLine(null);
          }
          persist();
        }}
        onRun={() => void run()}
        onCheck={() => void check()}
        checksLength={checks.length}
        starter={starter}
        kept={kept}
        onSwap={swap}
        runButtonRef={runButton}
        announce={announce}
        tab={tab}
        traceStep={traceStep}
        stepLine={stepLine}
        onEngineChange={setEngine}
        onModeChange={chooseMode}
        onCompatChange={(nextCompat) => {
          setEnv({ ...env, nuCompat: nextCompat });
          if (!sandbox) return;
          dirty.current = true;
          flush();
        }}
      />
      <WorkbenchResults
        baseId={baseId}
        stageNumber={props.stageNumber}
        trackId={props.trackId}
        tier={tier}
        panelsRef={panels}
        tabs={tabs}
        tab={tab}
        onTabChange={setTab}
        circuit={circuit}
        env={env}
        task={task}
        doc={doc}
        stdinRef={stdin}
        onPersist={persist}
        text={text}
        filesState={filesState}
        result={result}
        tracedCode={tracedCode.current}
        resultEngine={resultEngine}
        engine={engine}
        busy={busy}
        live={live}
        onInputModeChange={setInputMode}
        echoes={echoes}
        waiting={waiting}
        onReply={(reply) => answer.current(reply)}
        onStop={() => inFlight.current?.abort(STOP)}
        onRun={(changed) => void run(changed)}
        trace={trace}
        onStepLineChange={markStep}
        onInspect={props.onInspect}
        benchTier={benchTier}
        startMillis={scenario?.startMillis}
        analog={analog}
        onAnalogChange={changeAnalog}
        blynkInputs={blynkInputs}
        onBlynkChange={changeBlynk}
        showBlynkControls={hasBlynk}
        onButtonChange={(pressed) => {
          setButtonHeld(pressed);
          if (busy) pendingHeld.current = pressed;
          else void run(pressed);
        }}
        checksCount={checks.length}
        verdict={verdict}
      />
    </div>
  );
}
