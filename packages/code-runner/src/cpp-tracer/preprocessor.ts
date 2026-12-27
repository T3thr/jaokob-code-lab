import type { ExecutionProfile } from "@cp/curriculum-schema";
import { NODEMCU_PINS, NU_COMPAT, STANDARD_HEADERS, STRICT_REJECT } from "../core/nu-compat.ts";
import type { DiagnosticItem } from "../core/port.ts";
import { lex, type Token } from "./lexer.ts";

/** Headers whose functions the tracer implements; "conio.h" is added only on standard-c in NU 303203 Compat Mode. */
export const SUPPORTED_HEADERS = [
  ...STANDARD_HEADERS,
  "Arduino.h",
  "Wire.h",
  "LiquidCrystal_I2C.h",
] as const;
const PHASE3_HEADERS = [
  "WiFi.h",
  "WiFiClientSecure.h",
  "HTTPClient.h",
  "WebServer.h",
  "PubSubClient.h",
  "esp_now.h",
  "ThingSpeak.h",
  "BlynkSimpleEsp32.h",
] as const;
const NULL_HEADERS = ["stdio.h", "stdlib.h", "string.h"];

export interface Macro {
  name: string;
  tokens: Token[];
  /** Definition line; the macro applies to tokens after it (0 = predefined). */
  line: number;
  /** true when cleared by #undef. */
  undef?: boolean;
  /** Compat warning reported where the program first uses the macro. */
  note?: string;
}

export interface HeaderChunk {
  afterLine: number;
  file: string;
  tokens: Token[];
}

export interface Preprocessed {
  /** Source with directive lines blanked so every token keeps its original line number. */
  text: string;
  /** Every definition of each name in source order, so a use sees the one in force on its line. */
  macros: Map<string, Macro[]>;
  headers: Set<string>;
  /** Every #include and #define the source writes, in order; `headers` also holds the one Arduino adds. */
  directives: { text: "#include" | "#define"; header?: string; line: number }[];
  /** Expanded token chunks from included local `.h` files, spliced before main tokens past `afterLine`. */
  headerChunks: HeaderChunk[];
}

/** Expansion limits: a 30-level A → B B → C C chain would otherwise produce 2³⁰ tokens. */
const MAX_EXPANDED_TOKENS = 50_000;
const MAX_MACRO_DEPTH = 64;

/** Values from Arduino-ESP32 core 3.x esp32-hal-gpio.h / Print.h, auto-included like the Arduino IDE does. */
const ARDUINO_MACROS: Record<string, string> = {
  HIGH: "0x1",
  LOW: "0x0",
  INPUT: "0x01",
  OUTPUT: "0x03",
  INPUT_PULLUP: "0x05",
  LED_BUILTIN: "2",
  RISING: "0x01",
  FALLING: "0x02",
  CHANGE: "0x03",
  ONLOW: "0x04",
  ONHIGH: "0x05",
  // Places an ISR in IRAM on the real chip; the tracer has one memory, so it expands to nothing.
  IRAM_ATTR: "",
  NULL: "((void *)0)",
  DEC: "10",
  HEX: "16",
  OCT: "8",
  BIN: "2",
};

const WIFI_MACROS: Record<string, string> = {
  WL_CONNECTED: "3",
  WL_DISCONNECTED: "6",
  WIFI_STA: "1",
  WIFI_AP: "2",
};

const ESPNOW_MACROS: Record<string, string> = {
  ESP_OK: "0",
  ESP_NOW_SEND_SUCCESS: "0",
};

interface CondFrame {
  parentActive: boolean;
  branchActive: boolean;
  seenElse: boolean;
  line: number;
}

interface SharedPreprocessState {
  macros: Map<string, Macro[]>;
  headers: Set<string>;
  pragmaOnceDone: Set<string>;
  includeStack: string[];
  files: Record<string, string>;
}

export function preprocess(
  source: string,
  profile: ExecutionProfile,
  diagnostics: DiagnosticItem[],
  nuCompat = false,
  options?: { files?: Record<string, string>; fileName?: string },
): Preprocessed {
  const macros = new Map<string, Macro[]>();
  const headers = new Set<string>();
  const shared: SharedPreprocessState = {
    macros,
    headers,
    pragmaOnceDone: new Set(),
    includeStack: [options?.fileName ?? "main.c"],
    files: options?.files ?? {},
  };
  const define = (macro: Macro) =>
    macros.set(macro.name, [...(macros.get(macro.name) ?? []), macro]);
  const predefine = (name: string, body: string, note?: string) =>
    define({ name, tokens: lex(body, diagnostics, 0).slice(0, -1), line: 0, note });
  if (profile === "arduino-esp32") {
    headers.add("Arduino.h");
    for (const [name, body] of Object.entries(ARDUINO_MACROS)) predefine(name, body);
    if (nuCompat)
      for (const [name, { gpio, note }] of Object.entries(NODEMCU_PINS))
        predefine(name, String(gpio), note);
  }
  return preprocessUnit(
    source,
    profile,
    diagnostics,
    nuCompat,
    shared,
    options?.fileName,
    false,
  );
}

function preprocessUnit(
  source: string,
  profile: ExecutionProfile,
  diagnostics: DiagnosticItem[],
  nuCompat: boolean,
  shared: SharedPreprocessState,
  fileName: string | undefined,
  isLocalHeader: boolean,
): Preprocessed {
  const { macros, headers, pragmaOnceDone, includeStack, files } = shared;
  const directives: Preprocessed["directives"] = [];
  const headerChunks: HeaderChunk[] = [];
  const condStack: CondFrame[] = [];
  const isActive = () => condStack.every((frame) => frame.branchActive);
  const tag = fileName ? { file: fileName } : {};
  const define = (macro: Macro) =>
    macros.set(macro.name, [...(macros.get(macro.name) ?? []), macro]);
  const isDefined = (name: string) => {
    const last = macros.get(name)?.at(-1);
    return last !== undefined && !last.undef;
  };
  const predefine = (name: string, body: string) => {
    if (!isDefined(name)) define({ name, tokens: lex(body, diagnostics, 0).slice(0, -1), line: 0 });
  };
  /** The manual's console idioms belong to its C programs, never to a sketch. */
  const consoleCompat = nuCompat && profile === "standard-c";
  const sketch = profile === "arduino-esp32";

  const addWifiMacros = () => {
    for (const [name, body] of Object.entries(WIFI_MACROS)) predefine(name, body);
  };
  const addBlynkMacros = () => {
    addWifiMacros();
    for (let i = 0; i <= 15; i++) predefine(`V${i}`, String(i));
  };

  let inComment = false;
  let stopForPragmaOnce = false;
  const lines = source.split("\n").map((raw, index) => {
    if (stopForPragmaOnce) return "";
    const line = index + 1;
    const startsInComment = inComment;
    const comment = blockComment(raw, inComment);
    inComment = comment.inComment;
    // A "#" inside a block comment is comment text; a directive ends where a trailing comment opens.
    if (startsInComment || !raw.trimStart().startsWith("#")) return isActive() ? raw : "";
    const code = comment.openAt >= 0 ? raw.slice(0, comment.openAt) : raw;
    const blank = comment.openAt >= 0 ? "/*" : "";
    const text = code.trimStart();
    const indent = raw.length - raw.trimStart().length;
    const fail = (message: string, code = "preprocessor") =>
      diagnostics.push({ severity: "error", code, message, line, column: indent + 1, ...tag });
    const warn = (code: string, message: string) =>
      diagnostics.push({ severity: "warning", code, message, line, column: indent + 1, ...tag });

    const body = text.slice(1).trimStart();
    const directive = readIdentifier(body);
    const rest = body.slice(directive.length);

    if (directive === "ifdef" || directive === "ifndef") {
      const name = readIdentifier(rest.trimStart());
      if (!name) {
        fail(`#${directive} requires a macro name`);
        condStack.push({ parentActive: isActive(), branchActive: false, seenElse: false, line });
        return blank;
      }
      const parentActive = isActive();
      const matched = directive === "ifdef" ? isDefined(name) : !isDefined(name);
      condStack.push({ parentActive, branchActive: parentActive && matched, seenElse: false, line });
      return blank;
    }
    if (directive === "else") {
      const top = condStack.at(-1);
      if (!top) fail("#else without #if/#ifdef/#ifndef");
      else if (top.seenElse) fail("#else after #else");
      else {
        top.seenElse = true;
        top.branchActive = top.parentActive && !top.branchActive;
      }
      return blank;
    }
    if (directive === "endif") {
      if (!condStack.pop()) fail("#endif without #if/#ifdef/#ifndef");
      return blank;
    }
    if (!isActive()) return blank;

    if (directive === "pragma") {
      if (rest.trim() === "once") {
        if (fileName && pragmaOnceDone.has(fileName)) {
          stopForPragmaOnce = true;
          return blank;
        }
        if (fileName) pragmaOnceDone.add(fileName);
        return blank;
      }
      fail(`unsupported #pragma directive '${rest.trim()}'`);
      return blank;
    }
    if (directive === "undef") {
      const name = readIdentifier(rest.trimStart());
      if (!name) {
        fail("#undef requires a macro name");
        return blank;
      }
      define({ name, tokens: [], line, undef: true });
      return blank;
    }
    if (directive === "include") {
      const target = rest.trim();
      const close = target.startsWith("<") ? ">" : target.startsWith('"') ? '"' : "";
      const end = close ? target.indexOf(close, 1) : -1;
      if (end < 0) {
        fail('#include expects <FILENAME> or "FILENAME"');
        return blank;
      }
      const header = target.slice(1, end);

      // Local companion header lookup from request.files (quoted includes first).
      if (close === '"' && Object.hasOwn(files, header)) {
        if (includeStack.includes(header)) {
          fail(`circular include detected for '${header}'`, "circular-include");
          return blank;
        }
        if (pragmaOnceDone.has(header)) {
          directives.push({ text: "#include", header, line });
          return blank;
        }
        const before = new Map<string, number>();
        for (const [name, history] of macros) before.set(name, history.length);
        includeStack.push(header);
        const child = preprocessUnit(
          files[header] ?? "",
          profile,
          diagnostics,
          nuCompat,
          shared,
          header,
          true,
        );
        includeStack.pop();
        const childTokens = lex(child.text, diagnostics, 1, header);
        const childExpanded = expandMacros(childTokens, macros, diagnostics);
        const spliced = spliceTokens(childExpanded.slice(0, -1), child.headerChunks).map((t) => ({
          ...t,
          includeLine: t.includeLine ?? line,
        }));
        // Re-stamp macros created inside the header at this #include line so later main lines see them.
        for (const [name, history] of macros) {
          const prevLen = before.get(name) ?? 0;
          if (history.length > prevLen) {
            const added = history.slice(prevLen);
            const last = added.at(-1);
            if (last) history.push({ ...last, line });
          }
        }
        if (spliced.length > 0) headerChunks.push({ afterLine: line, file: header, tokens: spliced });
        directives.push({ text: "#include", header, line });
        return blank;
      }

      if (header === "conio.h") {
        if (!consoleCompat) {
          fail(
            profile === "standard-c" ? STRICT_REJECT.conio : STRICT_REJECT.conioSketch,
            "unsupported-header",
          );
          return blank;
        }
        warn("nu-compat-conio", NU_COMPAT.conio);
        headers.add(header);
        directives.push({ text: "#include", header, line });
        return blank;
      }
      if (sketch && header === "ESP8266WiFi.h") {
        if (!nuCompat) {
          fail(STRICT_REJECT.esp8266Wifi, "unsupported-header");
          return blank;
        }
        warn("nu-compat-esp8266-wifi", NU_COMPAT.esp8266Wifi);
        headers.add("ESP8266WiFi.h");
        headers.add("WiFi.h");
        addWifiMacros();
        directives.push({ text: "#include", header, line });
        return blank;
      }
      if (sketch && header === "BlynkSimpleEsp8266.h") {
        if (!nuCompat) {
          fail(STRICT_REJECT.blynkEsp8266, "unsupported-header");
          return blank;
        }
        warn("nu-compat-blynk-esp8266", NU_COMPAT.blynkEsp8266);
        headers.add("BlynkSimpleEsp8266.h");
        headers.add("BlynkSimpleEsp32.h");
        addBlynkMacros();
        directives.push({ text: "#include", header, line });
        return blank;
      }
      if (consoleCompat && close === '"' && STANDARD_HEADERS.includes(header))
        warn("nu-compat-quoted-header", NU_COMPAT.quotedHeader(header));
      const allowed =
        (SUPPORTED_HEADERS as readonly string[]).includes(header) ||
        (sketch && (PHASE3_HEADERS as readonly string[]).includes(header));
      if (!allowed) {
        const list = sketch
          ? [...SUPPORTED_HEADERS, ...PHASE3_HEADERS]
          : SUPPORTED_HEADERS;
        fail(
          `'${header}' is not available in the Tier A tracer (supported: ${list.map((h) => `<${h}>`).join(", ")})`,
          "unsupported-header",
        );
        return blank;
      }
      headers.add(header);
      directives.push({ text: "#include", header, line });
      if (header === "stdio.h") predefine("EOF", "(-1)");
      if (header === "stdlib.h") {
        predefine("EXIT_SUCCESS", "0");
        predefine("EXIT_FAILURE", "1");
      }
      if (NULL_HEADERS.includes(header) && !isDefined("NULL")) predefine("NULL", "((void *)0)");
      if (header === "WiFi.h" || header === "WiFiClientSecure.h") addWifiMacros();
      if (header === "esp_now.h") {
        addWifiMacros();
        for (const [name, body] of Object.entries(ESPNOW_MACROS)) predefine(name, body);
      }
      if (header === "BlynkSimpleEsp32.h") addBlynkMacros();
      return blank;
    }
    if (directive === "define") {
      const afterSpace = rest.trimStart();
      const name = readIdentifier(afterSpace);
      if (!name) {
        fail("macro names must be identifiers");
        return blank;
      }
      const value = afterSpace.slice(name.length);
      if (value.startsWith("(")) {
        // shortcut: object-like macros only, add parameter substitution when a lesson needs SQUARE(x)
        fail(`function-like macro '${name}' is not supported by the Tier A tracer`);
        return blank;
      }
      const tokens = lex(value, diagnostics, line, fileName).slice(0, -1);
      const previous = macros.get(name)?.at(-1);
      if (previous && !previous.undef && previous.line > 0 && !isLocalHeader) {
        warn(
          "macro-redefined",
          `'${name}' redefined (previous definition on line ${previous.line})`,
        );
      }
      define({ name, tokens, line });
      directives.push({ text: "#define", line });
      return blank;
    }
    fail(`unsupported preprocessing directive '#${directive}'`);
    return blank;
  });
  for (const unclosed of condStack) {
    diagnostics.push({
      severity: "error",
      code: "preprocessor",
      message: `unterminated conditional directive started on line ${unclosed.line}`,
      line: unclosed.line,
      column: 1,
      ...tag,
    });
  }
  return { text: lines.join("\n"), macros, headers, directives, headerChunks };
}

/** Inserts included header token chunks before the first main token strictly after each #include line. */
export function spliceTokens(mainTokens: Token[], headerChunks: readonly HeaderChunk[]): Token[] {
  if (headerChunks.length === 0) return mainTokens;
  const out: Token[] = [];
  let nextChunk = 0;
  for (const token of mainTokens) {
    while (nextChunk < headerChunks.length) {
      const chunk = headerChunks[nextChunk] as HeaderChunk;
      if (token.kind !== "eof" && token.line <= chunk.afterLine) break;
      out.push(...chunk.tokens);
      nextChunk++;
    }
    out.push(token);
  }
  return out;
}

/**
 * Replaces macro names with the definition in force on the use line, never re-expanding a macro
 * inside itself, and stops with a located error once expansion grows past the limits.
 */
export function expandMacros(
  tokens: Token[],
  macros: Map<string, Macro[]>,
  diagnostics: DiagnosticItem[],
): Token[] {
  const out: Token[] = [];
  const noted = new Set<Macro>();
  let expanded = 0;
  let stopped = false;
  const stop = (use: Token, message: string) => {
    stopped = true;
    diagnostics.push({
      severity: "error",
      code: "macro-expansion",
      message,
      line: use.line,
      column: use.col,
      ...(use.file && { file: use.file }),
    });
  };
  const expand = (token: Token, active: ReadonlySet<string>, use: Token) => {
    if (stopped) return;
    const history = token.kind === "ident" ? macros.get(token.text) : undefined;
    const macro = history?.findLast((m) => m.line < use.line);
    if (!macro || macro.undef || active.has(macro.name)) {
      if (active.size > 0 && ++expanded > MAX_EXPANDED_TOKENS) {
        stop(
          use,
          `macro expansion of '${use.text}' produced more than ${MAX_EXPANDED_TOKENS} tokens`,
        );
        return;
      }
      out.push(token);
      return;
    }
    if (active.size >= MAX_MACRO_DEPTH) {
      stop(use, `macro '${use.text}' expands more than ${MAX_MACRO_DEPTH} macros deep`);
      return;
    }
    if (macro.note && !noted.has(macro)) {
      noted.add(macro);
      diagnostics.push({
        severity: "warning",
        code: "nu-compat-pin-alias",
        message: macro.note,
        line: use.line,
        column: use.col,
        ...(use.file && { file: use.file }),
      });
    }
    const inside = new Set(active).add(macro.name);
    for (const part of macro.tokens)
      expand({ ...part, line: use.line, col: use.col, ...(use.file && { file: use.file }) }, inside, use);
  };
  for (const token of tokens) expand(token, new Set(), token);
  return out;
}

/** Tracks block comments across lines, skipping string and char literals and line comments. */
function blockComment(line: string, inComment: boolean): { inComment: boolean; openAt: number } {
  let open = inComment;
  let openAt = -1;
  let quote = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (open) {
      if (c === "*" && line[i + 1] === "/") {
        open = false;
        i++;
      }
    } else if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "/" && line[i + 1] === "/") break;
    else if (c === "/" && line[i + 1] === "*") {
      open = true;
      openAt = i;
      i++;
    }
  }
  return { inComment: open, openAt: open ? openAt : -1 };
}

function readIdentifier(text: string): string {
  let end = 0;
  while (end < text.length) {
    const c = text[end] ?? "";
    const ok =
      (c >= "a" && c <= "z") ||
      (c >= "A" && c <= "Z") ||
      c === "_" ||
      (end > 0 && c >= "0" && c <= "9");
    if (!ok) break;
    end++;
  }
  return text.slice(0, end);
}
