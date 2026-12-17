"use client";
import { useEffect, useRef } from "react";
import { Select } from "@wanderlust/ui";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers, placeholder as placeholderText } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { HighlightStyle, StreamLanguage, bracketMatching, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, type Completion, type CompletionContext } from "@codemirror/autocomplete";
import { linter, lintGutter } from "@codemirror/lint";
import { tags } from "@lezer/highlight";
import { checkScript } from "@wanderlust/engine/scriptLanguage";

/**
 * The script editor (F2f), the frozen app's (legacy/apps/web/app/(app)/ScriptEditor.tsx): highlighting, the script
 * language's own parser underlining a mistake's line, and run('…') naming a script not in the library underlined.
 * Suggestions are the library's names inside run('; the frozen app's game.… suggestions come with play (F3).
 */

export type LibraryScript = { name: string; description: string };

const scriptLanguage = StreamLanguage.define({
  name: "gamescript",
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match(/^(#|\/\/).*/)) return "comment";
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/) || stream.match(/^'(?:[^'\\]|\\.)*'?/)) return "string";
    if (stream.match(/^\d+(\.\d+)?/)) return "number";
    const word = stream.match(/^[A-Za-z_]\w*/) as RegExpMatchArray | null;
    if (word) {
      const before = stream.string.slice(0, stream.start).trimEnd();
      if (before.endsWith(".")) return "propertyName";
      const w = word[0].toLowerCase();
      if (/^(with|as|if|then|else|do|and|or|not)$/.test(w)) return "keyword";
      if (w === "on" && !before && !/^\s*(=|\+=|-=|\.|\[)/.test(stream.string.slice(stream.pos))) return "keyword";
      if (/^(true|false|null)$/.test(w)) return "atom";
      return "variableName";
    }
    if (stream.match(/^(\+=|-=|\*=|\/=|==|!=|<=|>=|&&|\|\||\+\+|--|[-+*/%<>=!?:])/)) return "operator";
    stream.next();
    return null;
  },
});

// Dark, on the app's theme (U3, Q8): the editor's own surface and lines from the theme's tokens; the highlighting in
// light tones that read on it.
const colours = HighlightStyle.define([
  { tag: tags.keyword, color: "#c4a7ff", fontWeight: "600" },
  { tag: tags.string, color: "#8fd8a0" },
  { tag: [tags.number, tags.atom], color: "#f0b35a" },
  { tag: tags.comment, color: "#8a8796", fontStyle: "italic" },
  { tag: tags.operator, color: "#c9c4b8" },
  { tag: tags.propertyName, color: "#86c5ef" },
]);

const theme = EditorView.theme({
  "&": { backgroundColor: "var(--color-surface-1)", color: "var(--color-fg)", border: "1px solid var(--color-line)", borderRadius: "6px", fontSize: "13px" },
  "&.cm-focused": { outline: "2px solid var(--color-amber)", outlineOffset: "1px" },
  ".cm-content": { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", minHeight: "16em", caretColor: "var(--color-fg)" },
  ".cm-cursor": { borderLeftColor: "var(--color-fg)" },
  ".cm-gutters": { backgroundColor: "var(--color-surface-2)", border: "none", color: "var(--color-fg-muted)" },
  ".cm-activeLine": { backgroundColor: "transparent" },
  ".cm-placeholder": { color: "var(--color-fg-muted)" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "var(--color-amber-tint)" },
  ".cm-tooltip": { backgroundColor: "var(--color-surface-2)", color: "var(--color-fg)", border: "1px solid var(--color-line)" },
  ".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: "var(--color-amber-tint)", color: "var(--color-fg)" },
}, { dark: true });

const syntaxCheck = linter((view) => {
  const error = checkScript(view.state.doc.toString());
  if (!error) return [];
  const m = error.match(/^Line (\d+): (.*)$/);
  const line = view.state.doc.line(Math.min(Math.max(1, Number(m?.[1] ?? 1)), view.state.doc.lines));
  return [{ from: line.from, to: line.to, severity: "error", message: m ? m[2]! : error }];
}, { delay: 250 });

function libraryCheck(library: () => LibraryScript[]) {
  return linter((view) => {
    const lower = new Set(library().map((s) => s.name.toLowerCase()));
    return [...view.state.doc.toString().matchAll(/\brun\s*\(\s*(['"])([^'"]*)\1/g)]
      .filter((m) => !lower.has(m[2]!.trim().toLowerCase()))
      .map((m) => ({ from: m.index!, to: m.index! + m[0].length, severity: "warning" as const, message: `There's no script called '${m[2]}' in the library` }));
  }, { delay: 250 });
}

/** Inside run('…: the library's scripts, closing the quote and bracket. */
function completions(library: () => LibraryScript[]) {
  return (ctx: CompletionContext) => {
    const line = ctx.state.doc.lineAt(ctx.pos);
    const call = line.text.slice(0, ctx.pos - line.from).match(/\brun\s*\(\s*(['"])([^'"]*)$/);
    if (!call) return null;
    const quote = call[1]!;
    return {
      from: ctx.pos - call[2]!.length,
      options: library().map((s): Completion => ({
        label: s.name, detail: s.description || undefined, type: "function",
        apply: (view, _c, from, to) => {
          const after = view.state.sliceDoc(to, to + 2);
          const extra = after.startsWith(`${quote})`) ? 2 : after.startsWith(quote) || after.startsWith(")") ? 1 : 0;
          const insert = `${s.name}${quote})`;
          view.dispatch({ changes: { from, to: to + extra, insert }, selection: { anchor: from + insert.length } });
        },
      })),
    };
  };
}

export function ScriptEditor({ value, onChange, library, disabled }: {
  /** Read once: a new script's text is a remount (key). */ value: string;
  onChange: (source: string) => void; library: LibraryScript[]; disabled?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef({ library, onChange });
  latest.current = { library, onChange };

  /** Puts run('name') at the cursor, on its own line if the line has something on it already. */
  const insertRun = (name: string) => {
    const v = view.current;
    if (!v) return;
    const q = name.includes("'") ? '"' : "'";
    const at = v.state.selection.main.head, line = v.state.doc.lineAt(at);
    const call = `run(${q}${name}${q})`;
    const insert = line.text.trim() ? `\n${call}` : call;
    const pos = line.text.trim() ? line.to : at;
    v.dispatch({ changes: { from: pos, insert }, selection: { anchor: pos + insert.length } });
    v.focus();
  };

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(), history(), indentUnit.of("   "), EditorState.tabSize.of(3),
          scriptLanguage, syntaxHighlighting(colours), bracketMatching(), closeBrackets(),
          autocompletion({ override: [completions(() => latest.current.library)], activateOnTyping: true }),
          syntaxCheck, libraryCheck(() => latest.current.library), lintGutter(),
          placeholderText("Like: game.doors['vault'].open = true"), theme, EditorView.lineWrapping,
          EditorView.contentAttributes.of({ "aria-label": "Script", spellcheck: "false" }),
          keymap.of([...closeBracketsKeymap, ...completionKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.updateListener.of((u) => u.docChanged && latest.current.onChange(u.state.doc.toString())),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // Created once; a different script remounts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-2" aria-disabled={disabled}>
      <div ref={host} />
      <p className="m-0 flex flex-wrap items-center gap-2 text-small text-fg-secondary">
        Run it from any other script with run(&apos;its name&apos;): it runs there, as part of that script.
        {library.length > 0 && (
          <Select aria-label="Insert a library script" className="w-auto!" value="" onChange={(e) => e.target.value && insertRun(e.target.value)}>
            <option value="">Insert a library script…</option>
            {library.map((s) => <option key={s.name} value={s.name} title={s.description}>{s.name}</option>)}
          </Select>
        )}
      </p>
    </div>
  );
}
