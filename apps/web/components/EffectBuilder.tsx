"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSystem } from "./System";
import { LIFECYCLE_SENTENCE, EFFECT_SENTENCE, checkRule, compile, compileLifecycle, idsUnder, readRule, render, type Filled, type Next, type Option, type Slot } from "@wanderlust/engine/effectGrammar";

/** First-blank choices, grouped as the editor shows them. */
const GROUPS: [string, string[]][] = [
  ["While it lasts", ["you", "are", "can", "autofail", "your", "nocrit", "aura"]],
  ["Rolls", ["roll", "attacked"]],
  ["When something happens", ["applied", "start", "end", "hitting", "attacks_you", "would_hit", "hit", "hit_by_source", "damaged", "moves"]],
];
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
/** What an optional part adds, on its button. */
const OPTIONAL_HINTS: Record<string, string> = { save: "a save", with: "melee only", limit: "a limit", plus: "plus a modifier", self: "and you", reaction: "as a reaction" };

/**
 * An effect's rules (or how long it lasts) as handbook sentences built blank by blank, moved from the frozen app (F2a):
 * each choice decides the blanks that follow, and a sentence shows only as far as its first empty blank. Or as text, a
 * line each, with what could come next offered as you type. The API checks the same grammar when it's saved.
 */
export function EffectBuilder({ initial, effects = [], grammar = "effect", onChange }: { initial: Filled[]; effects?: string[]; grammar?: "effect" | "lifecycle"; onChange: (rules: Filled[]) => void }) {
  const root = grammar === "lifecycle" ? LIFECYCLE_SENTENCE : EFFECT_SENTENCE;
  const [rules, setRules] = useState<Filled[]>(initial.length ? initial : [{}]);
  const [view, setView] = useState<"sentences" | "text">("sentences");
  const [text, setText] = useState("");
  const update = (i: number, next: Filled) => setRules((rs) => rs.map((r, j) => (j === i ? next : r)));
  const effectId = (name: string) => (effects.includes(name) ? 1 : -1);
  /** The rules a text says, a line each (a line that isn't a whole rule yet keeps what it has, so saving says what's missing). */
  const fromText = (t: string) => t.split("\n").filter((l) => l.trim()).map((l) => readRule(l, effects, root).filled);
  const switchTo = (v: "sentences" | "text") => {
    if (v === view) return;
    if (v === "text") setText(rules.filter((r) => Object.keys(r).length && !checkRule(r, root)).map((f) => render(f, root)).join("\n")); // an unfinished sentence doesn't carry over
    else { const rs = fromText(text); setRules(rs.length ? rs : [{}]); }
    setView(v);
  };
  const saved = view === "text" ? fromText(text) : rules.filter((r) => Object.keys(r).length);
  const savedKey = JSON.stringify(saved);
  useEffect(() => { onChange(JSON.parse(savedKey)); }, [savedKey]); // eslint-disable-line react-hooks/exhaustive-deps -- tell the form
  return (
    <fieldset className="builder" data-effect-builder={grammar}>
      <legend>{grammar === "lifecycle" ? "How long it lasts" : "Rules"}</legend>
      <div className="toggle" role="group" aria-label="Write as">
        {(["sentences", "text"] as const).map((v) => (
          <button key={v} type="button" className={`small ${view === v ? "" : "secondary"}`} aria-pressed={view === v} onClick={() => switchTo(v)}>{v === "sentences" ? "Sentences" : "Text"}</button>
        ))}
      </div>
      {view === "text" ? <TextView text={text} setText={setText} effectNames={effects} effectId={effectId} root={root} /> : rules.map((rule, i) => {
        const problem = Object.keys(rule).length ? checkRule(rule, root) : null;
        const out = grammar === "effect" && Object.keys(rule).length && !problem ? compile(rule, effectId) : null;
        const cannot = out && (out.creates ? "write the effect this makes as an effect of its own, then name it here" : !out.modifiers.length || out.notes.length ? out.notes.join("; ") : null);
        return (
          <div key={i} className="rule" data-rule={i}>
            <div className="sentence">
              <Blanks slots={root} rule={rule} set={(r) => update(i, r)} effects={effects} first={root[0]} />
              <button type="button" className="secondary small" aria-label="Remove rule" onClick={() => setRules((rs) => rs.filter((_, j) => j !== i))}>✕</button>
            </div>
            {problem && <p className="muted small">{cap(problem)}.</p>}
            {cannot && <p className="error small">Can&apos;t be saved yet: {cannot}.</p>}
          </div>
        );
      })}
      {view === "sentences" && <button type="button" className="secondary small" onClick={() => setRules((rs) => [...rs, {}])}>+ Add rule</button>}
      {grammar === "lifecycle" && (() => { const p = compileLifecycle(saved.filter((r) => !checkRule(r, root))).problem; return p ? <p className="error small">{cap(p)}.</p> : null; })()}
    </fieldset>
  );
}

/** The blanks of a sentence in order, stopping after the first one still empty (what comes next depends on it). */
function Blanks({ slots, rule, set, effects, first }: { slots: Slot[]; rule: Filled; set: (r: Filled) => void; effects: string[]; first: Slot | undefined }) {
  const { attributes } = useSystem();
  const out: React.ReactNode[] = [];
  const walk = (list: Slot[]): boolean => {
    for (const s of list) {
      const key = out.length;
      if (s.kind === "word") { out.push(<span key={key}>{s.text}</span>); continue; }
      if (s.kind === "optional") {
        if (rule[s.id] === undefined) {
          out.push(<button key={key} type="button" className="secondary small" onClick={() => set({ ...rule, [s.id]: 1 })}>+ {OPTIONAL_HINTS[s.id] ?? `${s.lead}…`}</button>);
          continue;
        }
        out.push(<button key={key} type="button" className="secondary small" title="Leave this part off" onClick={() => set(Object.fromEntries(Object.entries(rule).filter(([k]) => k !== s.id && !idsIn(s.slots).includes(k))))}>−</button>);
        out.push(<span key={`${key}l`}>{s.lead}</span>);
        if (!walk(s.slots)) return false;
        continue;
      }
      const v = rule[s.id];
      if (s.kind === "choice") {
        out.push(<ChoiceBlank key={key} slot={s} value={v === undefined ? undefined : String(v)} first={s === first} onPick={(value) => {
          const cleared = Object.fromEntries(Object.entries(rule).filter(([k]) => !idsUnder(s).includes(k)));
          set({ ...cleared, [s.id]: value });
        }} />);
        const o = s.options.find((x) => x.value === v);
        if (!o) return false;
        if (!walk(o.next ?? [])) return false;
        continue;
      }
      if (s.kind === "effect") {
        out.push(
          <select key={key} value={v === undefined ? "" : String(v)} aria-label={s.label} onChange={(e) => set({ ...rule, [s.id]: e.target.value })}>
            <option value="" disabled>{s.label}…</option>
            {effects.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>,
        );
        if (v === undefined || v === "") return false;
        continue;
      }
      if (s.kind === "amount") {
        const mod = typeof v === "string" && /^(your|its):/.test(v);
        out.push(
          <span key={key} className="amount">
            <select value={mod ? String(v).split(":")[0] : "n"} aria-label={`${s.label}: kind`} onChange={(e) => set({ ...rule, [s.id]: e.target.value === "n" ? "" : `${e.target.value}:${attributes[0]}` })}>
              <option value="n">dice or number</option>
              <option value="your">your … modifier</option>
              <option value="its">its … modifier</option>
            </select>
            {mod ? (
              <select value={String(v).split(":")[1]} aria-label={`${s.label}: attribute`} onChange={(e) => set({ ...rule, [s.id]: `${String(v).split(":")[0]}:${e.target.value}` })}>
                {attributes.map((a) => <option key={a} value={a}>{cap(a)}</option>)}
              </select>
            ) : (
              <input className="dice" placeholder="1d6" aria-label={s.label} value={v === undefined ? "" : String(v)} onChange={(e) => set({ ...rule, [s.id]: e.target.value.replace(/\s/g, "") })} />
            )}
            {mod && <span>modifier</span>}
          </span>,
        );
        if (v === undefined || v === "") return false;
        continue;
      }
      // Dice or a number.
      out.push(
        <input key={key} className={s.kind === "dice" ? "dice" : "number"} placeholder={s.kind === "dice" ? "2d6" : s.label} aria-label={s.label} inputMode={s.kind === "number" ? "numeric" : undefined}
          value={v === undefined ? "" : String(v)}
          onChange={(e) => { const t = e.target.value.replace(/\s/g, ""); set({ ...rule, [s.id]: s.kind === "number" && t !== "" && Number.isFinite(Number(t)) ? Number(t) : t }); }} />,
      );
      if (v === undefined || v === "") return false;
    }
    return true;
  };
  walk(slots);
  return <>{out.map((n, i) => <Fragment key={i}>{n}</Fragment>)}</>;
}

/** Every blank id inside some slots (to clear an optional part as it's taken off). */
const idsIn = (slots: Slot[]): string[] => slots.flatMap((s) => (s.kind === "word" ? [] : s.kind === "optional" ? [s.id, ...idsIn(s.slots)] : s.kind === "choice" ? [s.id, ...s.options.flatMap((o) => idsIn(o.next ?? []))] : [s.id]));

/** A choice blank: a dropdown of its options (the sentence's first one grouped). */
function ChoiceBlank({ slot, value, first, onPick }: { slot: Extract<Slot, { kind: "choice" }>; value?: string; first: boolean; onPick: (v: string) => void }) {
  const opt = (o: Option) => <option key={o.value} value={o.value}>{o.text || "(untyped)"}</option>;
  const grouped = first && GROUPS.some(([, values]) => slot.options.some((o) => values.includes(o.value)));
  return (
    <select className={value === undefined ? "next" : undefined} value={value ?? "__"} aria-label={slot.label} onChange={(e) => onPick(e.target.value)}>
      <option value="__" disabled>{slot.label}…</option>
      {grouped
        ? GROUPS.map(([label, values]) => <optgroup key={label} label={label}>{slot.options.filter((o) => values.includes(o.value)).map(opt)}</optgroup>)
        : slot.options.map(opt)}
    </select>
  );
}

/**
 * The rules as text, a line each, with what could come next where the line the cursor is on stops (Tab or Enter takes
 * the highlighted one, arrows move, Escape closes). Each line is read against the same grammar.
 */
function TextView({ text, setText, effectNames, effectId, root }: { text: string; setText: (t: string) => void; effectNames: string[]; effectId: (n: string) => number; root: Slot[] }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState(text.length);
  const [pick, setPick] = useState(0);
  const [closed, setClosed] = useState(false);
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (caret.current === null || !area.current) return;
    area.current.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [text]);
  const at = (pos: number) => { const start = text.lastIndexOf("\n", pos - 1) + 1; return { start, read: readRule(text.slice(start, pos), effectNames, root) }; };
  const { read } = at(cursor);
  const offers: Next[] = closed ? [] : read.next.filter((n) => !n.hint).slice(0, 12);
  const hints = read.next.filter((n) => n.hint).map((n) => n.text);
  const take = (n: Next) => {
    const pos = area.current?.selectionStart ?? cursor, here = at(pos);
    const cut = pos - here.read.partial.length, lead = cut > here.start && !/[\s(]$/.test(text.slice(0, cut)) ? " " : "";
    const word = /^(DC|up to|needing|using(?: your(?: reaction)?)?)$/.test(n.text) ? `(${n.text}` : n.text;
    const add = `${n.text === "." ? "" : lead}${word}${n.text === "." ? "" : " "}`;
    caret.current = cut + add.length;
    setText(text.slice(0, cut) + add + text.slice(pos));
    setCursor(cut + add.length);
    setPick(0);
    area.current?.focus();
  };
  const lines = text.split("\n");
  return (
    <div className="text-view">
      <textarea ref={area} rows={Math.max(4, lines.length + 1)} value={text} spellCheck={false} aria-label="Rules as text"
        placeholder="One rule a line, e.g. When you hit a creature, add 1d6 fire damage."
        onChange={(e) => { setText(e.target.value); setCursor(e.target.selectionStart); setClosed(false); setPick(0); }}
        onSelect={(e) => setCursor(e.currentTarget.selectionStart)}
        onKeyDown={(e) => {
          if (!offers.length) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setPick((p) => (p + 1) % offers.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setPick((p) => (p - 1 + offers.length) % offers.length); }
          else if (e.key === "Tab" || (e.key === "Enter" && read.partial)) { e.preventDefault(); take(offers[pick] ?? offers[0]!); }
          else if (e.key === "Escape") setClosed(true);
        }} />
      {(offers.length > 0 || hints.length > 0) && (
        <p className="suggestions small">
          <span className="muted">Next:</span>
          {offers.map((n, i) => <button key={n.text} type="button" className={`small ${i === pick ? "" : "secondary"}`} onMouseDown={(e) => { e.preventDefault(); take(n); }}>{n.text === "." ? "(end)" : n.text}</button>)}
          {hints.map((h) => <span key={h} className="muted">type {h === "2d6" || h === "1d6" ? `dice (${h})` : `a number (${h})`}</span>)}
        </p>
      )}
      <ul className="line-status small">
        {lines.map((l, i) => {
          if (!l.trim()) return null;
          const r = readRule(l, effectNames, root), out = r.complete && root === EFFECT_SENTENCE ? compile(r.filled, effectId) : null;
          const bad = !r.complete ? (r.error ?? "unfinished") : out && (out.creates || !out.modifiers.length || out.notes.length) ? `can't be saved yet: ${out.creates ? "write the effect this makes as an effect of its own" : out.notes.join("; ")}` : "";
          return <li key={i} className={bad ? "error" : "muted"}>Line {i + 1}: {bad || "✓"}</li>;
        })}
      </ul>
    </div>
  );
}
