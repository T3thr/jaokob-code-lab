"use client";

import { indentWithTab, temporarilySetTabFocusMode } from "@codemirror/commands";
import { cpp } from "@codemirror/lang-cpp";
import { HighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { Decoration, keymap } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { basicSetup, EditorView } from "codemirror";
import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";

/** Syntax colors are design tokens, so both themes keep their WCAG contrast. */
const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.modifier], color: "var(--color-accent-ink)" },
  { tag: [tags.typeName, tags.standard(tags.typeName)], color: "var(--color-semantic-pass)" },
  { tag: [tags.number, tags.bool, tags.atom], color: "var(--color-voltage-high)" },
  { tag: [tags.string, tags.character, tags.escape], color: "var(--color-semantic-warn)" },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: "var(--color-text-muted)" },
  { tag: [tags.processingInstruction, tags.macroName], color: "var(--color-accent-primary)" },
  { tag: tags.invalid, color: "var(--color-semantic-error)" },
]);

const theme = EditorView.theme({
  "&": {
    color: "var(--color-text-primary)",
    backgroundColor: "var(--color-bg-surface)",
    fontSize: "14px",
    height: "100%",
  },
  ".cm-scroller": { fontFamily: "var(--cp-font-mono)", lineHeight: "22px" },
  // Ligatures would merge != <= >> into one glyph a beginner cannot read apart.
  ".cm-content": { fontVariantLigatures: "none", caretColor: "var(--color-text-primary)" },
  ".cm-gutters": {
    backgroundColor: "var(--color-bg-deepest)",
    color: "var(--color-text-muted)",
    borderRight: "1px solid var(--color-border-hairline)",
    fontVariantNumeric: "tabular-nums",
  },
  ".cm-activeLine": { backgroundColor: "var(--color-accent-tint)" },
  ".cm-activeLineGutter": { backgroundColor: "var(--color-accent-tint)" },
  "&.cm-focused": { outline: "2px solid var(--color-accent-primary)", outlineOffset: "-2px" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": {
    backgroundColor: "var(--color-accent-tint)",
  },
  // The debugger's line: the accent bar tells it apart from the caret line, which shares the tint.
  ".cm-stepLine": {
    backgroundColor: "var(--color-accent-tint)",
    boxShadow: "inset 2px 0 0 var(--color-accent-primary)",
  },
  ".cm-cursor": { borderLeftColor: "var(--color-text-primary)" },
});

const stepMark = Decoration.line({ class: "cm-stepLine" });

export interface CodeEditorProps {
  /** Initial document; later changes come from the learner, so this is read once per key. */
  initialCode: string;
  label: string;
  onChange: (code: string) => void;
  /** Ctrl+Enter or Cmd+Enter. */
  onRun: () => void;
  /** 1-based line the step debugger stands on; null, undefined or a line past the end marks nothing. */
  activeLine?: number | null;
}

/**
 * CodeMirror 6 with C/C++ highlighting; Ctrl/Cmd+Enter runs instead of inserting a line, Tab and
 * Shift+Tab indent, and Escape then Tab moves the focus on.
 */
export function CodeEditor({
  initialCode,
  label,
  onChange,
  onRun,
  activeLine = null,
}: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView>(null);
  const stepLine = useRef<number | null>(null);
  const change = useEffectEvent(onChange);
  const run = useEffectEvent(onRun);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the view owns the document after mount; a new initialCode means a remount (key)
  useEffect(() => {
    if (!host.current) return;
    const view = new EditorView({
      parent: host.current,
      doc: initialCode,
      extensions: [
        // Keymaps are DOM handlers too, at the same precedence: listed before basicSetup, this one
        // runs first and wins over its Mod-Enter blank line.
        EditorView.domEventHandlers({
          keydown(event) {
            if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return false;
            event.preventDefault();
            run();
            return true;
          },
        }),
        // One Escape, then Tab or Shift+Tab leaves the editor (WCAG 2.1.2). basicSetup's own Escape stops
        // at collapsing a selection, so this runs before it and passes the key on: the selection still
        // collapses and the search panel still closes. An open completion list outranks both.
        keymap.of([
          {
            key: "Escape",
            run: (view) => {
              temporarilySetTabFocusMode(view);
              return false;
            },
          },
        ]),
        basicSetup,
        indentUnit.of("  "),
        keymap.of([indentWithTab]),
        // A phone shows about 37 columns: a wrapped comment still reads, a clipped one does not.
        EditorView.lineWrapping,
        cpp(),
        syntaxHighlighting(highlight),
        theme,
        EditorView.contentAttributes.of({
          "aria-label": label,
          "aria-keyshortcuts": "Control+Enter Meta+Enter Tab Shift+Tab Escape",
        }),
        EditorView.decorations.of(({ state }) => {
          const line = stepLine.current;
          if (line === null || line < 1 || line > state.doc.lines) return Decoration.none;
          return Decoration.set(stepMark.range(state.doc.line(line).from));
        }),
        // The step effect below has already scrolled the editor to its line; CodeMirror's own scroll for it
        // would move the page too.
        EditorView.scrollHandler.of(
          ({ state }, range, { y }) =>
            y === "center" &&
            stepLine.current !== null &&
            stepLine.current <= state.doc.lines &&
            range.head === state.doc.line(stepLine.current).from,
        ),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) change(update.state.doc.toString());
        }),
      ],
    });
    editor.current = view;
    return () => {
      editor.current = null;
      view.destroy();
    };
  }, []);

  // Before paint, like MemoryView's report: a step and its marked line never show a frame apart.
  useLayoutEffect(() => {
    stepLine.current = activeLine;
    const view = editor.current;
    if (!view) return;
    view.dispatch({});
    if (activeLine === null || activeLine < 1 || activeLine > view.state.doc.lines) return;
    // Scrolls the editor only: EditorView.scrollIntoView would also move the page under the learner.
    const { from } = view.state.doc.line(activeLine);
    const { top, bottom } = view.lineBlockAt(from);
    const { scrollTop, clientHeight } = view.scrollDOM;
    if (top < scrollTop || bottom > scrollTop + clientHeight)
      view.scrollDOM.scrollTop = Math.max(0, (top + bottom - clientHeight) / 2);
    // Scrolled off the page, CodeMirror stops drawing new lines: name this one, so its mark is there on return.
    if (from < view.viewport.from || from > view.viewport.to)
      view.dispatch({ effects: EditorView.scrollIntoView(from, { y: "center" }) });
  }, [activeLine]);

  return (
    <div
      ref={host}
      className="h-full min-h-[320px] overflow-hidden rounded-[8px] border border-hairline"
    />
  );
}
