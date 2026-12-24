import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ConditionDraft, SystemView } from "@wanderlust/contracts";
import { inputId, type Scope } from "../lib/condition-test";

type Draft = Pick<ConditionDraft, "name" | "inputs">;
type Answer = Promise<{ revision?: number; error?: string }>;
export type EditorProps<P> = { system: SystemView; revision: number; piece?: P; placed: boolean; close: () => void; saved: (revision: number, name?: string) => void; place: (p: P) => void };

/** One condition or filter over the canvas: its name, inputs, test and examples. The rule's diagram behind it doesn't grow. */
export function PieceEditor<P extends { id: string; name: string; usedBy: string[]; platform?: boolean }, D extends Draft>({ noun, example, system, revision, piece, first, locked, placed, close, saved, place, save, remove, children }: EditorProps<P> & {
  noun: string; example: string; first: D; locked: boolean;
  save: (draft: D, revision: number) => Answer; remove: (revision: number) => Answer;
  children: (draft: D, set: (d: D) => void, scope: Scope, usedBy: ReactNode) => ReactNode;
}) {
  const [draft, setDraft] = useState<D>(first);
  const [problem, say] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, ask] = useState<"close" | "remove" | null>(null);
  const [adding, setAdding] = useState({ name: "", type: "creature" });
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const changed = JSON.stringify(draft) !== JSON.stringify(first);
  // What uses it was built for the inputs it has.
  const users = [...(piece?.platform ? ["the platform"] : []), ...(piece?.usedBy ?? []), ...(placed ? ["this diagram"] : [])];
  const fixed = users.length > 0 || locked;
  const scope = draft.inputs.map((i) => ({ id: i.id, label: i.name || i.id, type: i.type }));

  async function run(work: () => Promise<{ revision?: number; error?: string }>, name?: string) {
    setBusy(true);
    try {
      const r = await work();
      if (r.revision) saved(r.revision, name);
      else say(r.error ?? "That wasn't saved. Your changes are still here.");
    } catch {
      say("That wasn't saved. Check the connection and try again. Your changes are still here.");
    } finally {
      setBusy(false);
    }
  }
  function addInput() {
    const name = adding.name.trim(), id = inputId(name, draft.inputs.map((i) => i.id));
    if (!name) return;
    setDraft({ ...draft, inputs: [...draft.inputs, { id, name, type: adding.type }] });
    setAdding({ ...adding, name: "" });
  }
  return (
    <section className="sg-condition" role="dialog" aria-label={piece?.name ?? "New " + noun}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); if (changed) ask("close"); else close(); } }}>
      <header>
        <h2 ref={heading} tabIndex={-1}>{piece?.name ?? "New " + noun}</h2>
        {piece && <button disabled={changed} title={changed ? "Save it first" : undefined} onClick={() => place(piece)}>Place on canvas</button>}
        <button onClick={() => (changed ? ask("close") : close())}>Close</button>
      </header>
      <label>Name
        <input value={draft.name} maxLength={100} placeholder={example} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </label>
      <small>Inputs</small>
      {draft.inputs.map((i, n) => (
        <div key={i.id} className="sg-input">
          <input aria-label={"Input " + (n + 1) + " name"} value={i.name} maxLength={30}
            onChange={(e) => setDraft({ ...draft, inputs: draft.inputs.map((x) => (x.id === i.id ? { ...x, name: e.target.value } : x)) })} />
          <span>{system.vocabulary.types.find((t) => t.id === i.type)?.label ?? "Any"}</span>
          <button aria-label={"Remove input " + i.name} disabled={fixed}
            onClick={() => setDraft({ ...draft, inputs: draft.inputs.filter((x) => x.id !== i.id) })}>×</button>
        </div>
      ))}
      {fixed ? <p>{locked && !users.length ? "Its inputs are locked." : "Used by " + users.join("; ") + ", so inputs can be renamed but not added or removed."}</p> : (
        <div className="sg-input">
          <input aria-label="New input name" value={adding.name} maxLength={30} placeholder="creature"
            onChange={(e) => setAdding({ ...adding, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") addInput(); }} />
          <select aria-label="New input type" value={adding.type} onChange={(e) => setAdding({ ...adding, type: e.target.value })}>
            {system.vocabulary.types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <button disabled={!adding.name.trim()} onClick={addInput}>Add input</button>
        </div>
      )}
      {children(draft, setDraft, scope, piece && <><small>Used by</small><p>{users.length ? users.join("; ") + "." : "Nothing yet."}</p></>)}
      {problem && <p role="alert" className="sg-problem">{problem}</p>}
      {asking ? (
        <footer>
          <span>{asking === "close" ? "Leave without saving your changes?" : `Remove ${piece!.name} from the system?`}</span>
          <button onClick={() => (asking === "close" ? close() : void run(() => remove(revision)))}>{asking === "close" ? "Discard changes" : "Remove"}</button>
          <button onClick={() => ask(null)}>Keep {asking === "close" ? "editing" : "it"}</button>
        </footer>
      ) : (
        <footer>
          <button className="sg-primary" disabled={busy || !changed}
            onClick={() => void run(() => save(draft, revision), draft.name.trim())}>{busy ? "Saving…" : "Save " + noun}</button>
          {piece && <button className="sg-remove" onClick={() => (users.length ? say(`${piece.name} is used by ${users.join("; ")}, so it can't be removed.`) : ask("remove"))}>Remove {noun}</button>}
        </footer>
      )}
    </section>
  );
}
