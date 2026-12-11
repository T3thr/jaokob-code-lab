"use client";

import { cpp } from "@codemirror/lang-cpp";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { basicSetup, EditorView } from "codemirror";
import { useEffect, useEffectEvent, useRef } from "react";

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
  ".cm-cursor": { borderLeftColor: "var(--color-text-primary)" },
});

export interface CodeEditorProps {
  /** Initial document; later changes come from the learner, so this is read once per key. */
  initialCode: string;
  label: string;
  onChange: (code: string) => void;
  /** Ctrl+Enter or Cmd+Enter. */
  onRun: () => void;
}

/** CodeMirror 6 with C/C++ highlighting; Ctrl/Cmd+Enter runs instead of inserting a line. */
export function CodeEditor({ initialCode, label, onChange, onRun }: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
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
        basicSetup,
        cpp(),
        syntaxHighlighting(highlight),
        theme,
        EditorView.contentAttributes.of({ "aria-label": label, "aria-keyshortcuts": "Control+Enter Meta+Enter" }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) change(update.state.doc.toString());
        }),
      ],
    });
    return () => view.destroy();
  }, []);

  return <div ref={host} className="h-full min-h-[320px] overflow-hidden rounded-[8px] border border-hairline" />;
}
