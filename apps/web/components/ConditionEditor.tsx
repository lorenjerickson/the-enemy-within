import { useEffect, useRef, useState } from "react";
import type { ConditionDraft, ConditionResult, ConditionView, SystemView } from "@wanderlust/contracts";
import { removeCondition, saveCondition, tryCondition } from "../app/condition-actions";
import { draftOf, inputId } from "../lib/condition-test";
import { ConditionExamples } from "./ConditionExamples";
import { TestEditor } from "./ConditionTest";

export function ConditionRows({ rows }: { rows: ConditionView["rows"] }) {
  return <ul className="sg-test-rows">{rows.map((r, i) => <li key={i} style={{ paddingLeft: r.depth * 14 }}>{r.text}</li>)}</ul>;
}

/** One condition over the canvas: its name, inputs, test and examples. The rule's diagram behind it doesn't grow. */
export function ConditionEditor({ system, revision, condition, placed, close, saved, place }: {
  system: SystemView; revision: number; condition?: ConditionView; placed: boolean;
  close: () => void; saved: (revision: number, name?: string) => void; place: (c: ConditionView) => void;
}) {
  const [first] = useState(() => draftOf(condition));
  const [draft, setDraft] = useState<ConditionDraft>(first);
  const [problem, say] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, ask] = useState<"close" | "remove" | null>(null);
  const [adding, setAdding] = useState({ name: "", type: "creature" });
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const changed = JSON.stringify(draft) !== JSON.stringify(first);
  const locked = !!condition && !condition.test;
  // What uses it was built for the inputs it has.
  const users = [...(condition?.platform ? ["the platform"] : []), ...(condition?.usedBy ?? []), ...(placed ? ["this diagram"] : [])];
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
    <section className="sg-condition" role="dialog" aria-label={condition?.name ?? "New condition"}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); if (changed) ask("close"); else close(); } }}>
      <header>
        <h2 ref={heading} tabIndex={-1}>{condition?.name ?? "New condition"}</h2>
        {condition && <button disabled={changed} title={changed ? "Save it first" : undefined} onClick={() => place(condition)}>Place on canvas</button>}
        <button onClick={() => (changed ? ask("close") : close())}>Close</button>
      </header>
      <label>Name
        <input value={draft.name} maxLength={100} placeholder="Is bloodied" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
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
      <small>True when</small>
      {locked ? <><ConditionRows rows={condition!.rows} /><p>This test has parts that can&apos;t be edited here yet.</p></>
        : draft.test && <TestEditor test={draft.test} scope={scope} system={system} self={condition?.id} change={(test) => setDraft({ ...draft, test })} />}
      {condition && <><small>Used by</small><p>{users.length ? users.join("; ") + "." : "Nothing yet."}</p></>}
      {draft.inputs.some((i) => i.type === "any") ? <p>Examples aren&apos;t available for this condition yet.</p> : (
        <ConditionExamples draft={draft} results={condition?.examples.map((e) => e.result) ?? []} change={(examples) => setDraft({ ...draft, examples })}
          attempt={(facts, expect) => tryCondition(system.id, { ...(condition ? { id: condition.id } : {}), condition: { ...draft, examples: [], name: draft.name.trim() || "New condition", test: locked ? null : draft.test }, facts, expect }) as Promise<{ result?: ConditionResult; error?: string }>} />
      )}
      {problem && <p role="alert" className="sg-problem">{problem}</p>}
      {asking ? (
        <footer>
          <span>{asking === "close" ? "Leave without saving your changes?" : `Remove ${condition!.name} from the system?`}</span>
          <button onClick={() => (asking === "close" ? close() : void run(() => removeCondition(system.id, condition!.id, revision)))}>{asking === "close" ? "Discard changes" : "Remove"}</button>
          <button onClick={() => ask(null)}>Keep {asking === "close" ? "editing" : "it"}</button>
        </footer>
      ) : (
        <footer>
          <button className="sg-primary" disabled={busy || !changed}
            onClick={() => void run(() => saveCondition(system.id, { ...draft, test: locked ? null : draft.test }, revision, condition?.id), draft.name.trim())}>{busy ? "Saving…" : "Save condition"}</button>
          {condition && <button className="sg-remove" onClick={() => (users.length ? say(`${condition.name} is used by ${users.join("; ")}, so it can't be removed.`) : ask("remove"))}>Remove condition</button>}
        </footer>
      )}
    </section>
  );
}
