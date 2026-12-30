import { isAppRow } from "@wanderlust/engine/system/platform";
import { useLayoutEffect, useRef, useState } from "react";
import type { Diagram, SystemView } from "@wanderlust/contracts";
import { type Card, moveValue, nameValue, removeValue } from "../lib/diagram";
import { valueUsers } from "../lib/value-users";

type List = SystemView["enums"][number];

/** An enum's values, changed on its own node: a line each. Enter goes on to the next one. */
export function EnumRows({ card, doc, list, edit, say }: { card: Card; doc: Diagram; /** The system list it draws, or nothing for an enum not saved yet. */ list?: List; edit: (fn: (c: Card) => void) => void; say: (words: string) => void }) {
  // Where a value is being typed that isn't one yet.
  const [next, setNext] = useState<number>();
  const usedBy = (name: string) => list?.values.find((v) => v.value === name)?.users ?? [];
  /** Whether it can be called that; if so it is, and `on` says whether another follows. */
  function name(at: number, text: string, fresh: boolean, on: boolean) {
    const was = fresh ? "" : card.rows[at]!.name, to = text.trim().toLowerCase();
    if (!to && fresh) { setNext(undefined); return true; }
    if (to && to !== was) {
      const problem = nameValue(structuredClone(card), at, to, fresh);
      if (problem) { say(problem); return false; }
      say("");
      edit((c) => void nameValue(c, at, to, fresh));
    }
    setNext(on ? at + 1 : undefined);
    return true;
  }
  const typing = (at: number) => <div key={"new" + at + ":" + card.rows.length} className="sg-enum-value"><ValueName label="New value" value="" start done={(text, on) => name(at, text, true, on)} leave={() => setNext(undefined)} /></div>;
  return (
    <div className="sg-edit sg-enum">
      {card.rows.flatMap((r, i) => {
        const users = usedBy(r.name), why = users.length ? `“${r.name}” is used by ${users.join(" and ")}, so it can't be renamed or removed.` : undefined;
        // What the canvas draws follows a value's new name, so that only keeps it from being removed.
        const kept = () => { const drawn = why ? [] : valueUsers(doc, r.id); return why ?? (drawn.length ? `“${r.name}” is used by ${drawn.join(" and ")}, so it can't be removed.` : undefined); };
        return [...(next === i ? [typing(i)] : []), isAppRow(card, r) ? <div key={r.id} className="sg-edit-row sg-own"><b>{r.name}</b><span className="sg-muted">in every system</span></div> : <div key={r.id} className="sg-enum-value">
          <ValueName label={"Value " + (i + 1)} value={r.name} locked={why} say={say} done={(text, on) => name(i, text, false, on)} />
          <button type="button" className="nodrag nopan" aria-label={`Move ${r.name} up`} disabled={i === 0} onClick={() => edit((c) => moveValue(c, i, -1))}>↑</button>
          <button type="button" className="nodrag nopan" aria-label={`Move ${r.name} down`} disabled={i === card.rows.length - 1} onClick={() => edit((c) => moveValue(c, i, 1))}>↓</button>
          <button type="button" className="nodrag nopan" aria-label={"Remove " + r.name} title={why} onClick={() => { const no = kept(); if (no) say(no); else edit((c) => removeValue(c, r.id)); }}>×</button>
        </div>];
      })}
      {next !== undefined && next >= card.rows.length && typing(card.rows.length)}
      <button type="button" className="nodrag nopan" onClick={() => setNext(card.rows.length)}>＋ Add value</button>
    </div>
  );
}

function ValueName({ value, label, start, locked, say, done, leave }: { value: string; label: string; start?: boolean; locked?: string; say?: (words: string) => void; done: (text: string, on: boolean) => boolean; leave?: () => void }) {
  const [text, setText] = useState(value), box = useRef<HTMLInputElement>(null), over = useRef(false);
  useLayoutEffect(() => setText(value), [value]);
  useLayoutEffect(() => { if (start) box.current!.focus({ preventScroll: true }); }, [start]);
  return <input ref={box} className="nodrag nopan" aria-label={label} value={text} maxLength={30} readOnly={!!locked} title={locked} placeholder={start ? "new value" : undefined}
    onChange={(e) => setText(e.target.value)} onFocus={() => { over.current = false; }}
    onBlur={() => { if (!over.current && !done(text, false)) { if (start) leave?.(); else setText(value); } }}
    onKeyDown={(e) => {
      e.stopPropagation();
      if (e.key === "Enter") { over.current = true; over.current = done(text, true); }
      else if (e.key === "Escape") { over.current = true; setText(value); if (start) leave?.(); else e.currentTarget.blur(); }
      else if (locked && (e.key.length === 1 || e.key === "Backspace" || e.key === "Delete") && !e.metaKey && !e.ctrlKey) say?.(locked);
    }} />;
}

/** What the panel says of an enum: why it can't be changed on its node, or that changing it does so everywhere. */
export function EnumNote({ list, base }: { list?: List; base: string }) {
  if (!list || list.editable) return <p>Change its name and values on the block. This is the system&apos;s own list: changing it here changes it everywhere, including on Lists.</p>;
  return list.id === "attribute"
    ? <p>Locked here. Change attributes on the <a href={base + "/kinds/character"}>character page</a>.</p>
    : <p>Locked. You can&apos;t change this list yet.</p>;
}
