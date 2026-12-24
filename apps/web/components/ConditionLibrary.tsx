import { useState } from "react";
import type { Diagram } from "@wanderlust/contracts";
import type { Card } from "../lib/diagram";
import { defineCondition, logic, type Definition } from "../lib/conditions";

export const conditionMime = "application/x-wanderlust-condition";

export function ConditionLibrary({ definitions, place, save }: {
  definitions: Definition[];
  place: (def: Definition) => void;
  save: (def: Definition) => void;
}) {
  const [draft, setDraft] = useState<Definition>();
  const duplicate = draft && definitions.some((d) => d.id !== draft.id &&
    d.name.toLowerCase() === draft.name.trim().toLowerCase());
  return (
    <section className="sg-library">
      <small>Conditions</small>
      {definitions.length > 0 && <p>Drag onto the canvas or click to add a use.</p>}
      {definitions.map((d) => (
        <div key={d.id} className="sg-definition">
          <button draggable onDragStart={(e) => {
            e.dataTransfer.setData(conditionMime, d.id);
            e.dataTransfer.effectAllowed = "copy";
          }} onClick={() => place(d)}>
            {d.name}
            <span className="sg-muted">{logic(d)}</span>
          </button>
          <button aria-label={"Edit " + d.name} onClick={() => setDraft(d)}>Edit</button>
        </div>
      ))}
      {!draft ? <button onClick={() => setDraft(defineCondition(""))}>＋ New condition</button> :
        <form onSubmit={(e) => {
          e.preventDefault();
          if (!draft.name.trim() || duplicate) return;
          save({ ...draft, name: draft.name.trim() });
          setDraft(undefined);
        }}>
          <label>Condition name
            <input value={draft.name} maxLength={100} placeholder="Creature in Area"
              onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          {duplicate && <p role="alert">Choose a different name.</p>}
          <small>Parameters</small>
          <p>creature · Creature (input)<br />area · Area (input)</p>
          <label>Test the creature’s token center
            <select value={draft.test.negate ? "outside" : "inside"} onChange={(e) =>
              setDraft({ ...draft, test: { ...draft.test, negate: e.target.value === "outside" } })}>
              <option value="inside">Is inside Area</option>
              <option value="outside">Is outside Area</option>
            </select>
          </label>
          <p>True when {logic(draft)}</p>
          <button disabled={!draft.name.trim() || !!duplicate}>
            {definitions.some((d) => d.id === draft.id) ? "Update all uses" : "Add to library"}
          </button>
          <button type="button" onClick={() => setDraft(undefined)}>Cancel</button>
        </form>}
    </section>
  );
}

export function ConditionInfo({ card, doc }: { card: Card; doc: Diagram }) {
  if (card.filterBy === "condition" || (card.conditionId && card.rows.length === 2))
    return <p>Legacy list filter. Select its Filter to upgrade a compatible loop.</p>;
  if (card.filterBy === "item") return (
    <>
      <small>Filter one Creature</small>
      <p>Connect For each.current to both item and Condition.creature. Connect the Boolean result to condition.</p>
      <p>True forwards the same Creature through passed. False skips the remaining steps for this item and advances the loop.</p>
    </>
  );
  const def = doc.conditions?.find((d) => d.id === card.conditionId);
  return (
    <>
      <strong>{def?.name}</strong>
      <small>Shared test</small>
      <p>{def && logic(def)}</p>
      <small>This use</small>
      {card.rows.filter((r) => r.group === "Inputs").map((r) => {
        const wire = doc.wires.find((w) => w.target === card.id && w.targetHandle === r.id);
        const source = doc.cards.find((c) => c.id === wire?.source);
        const port = source?.rows.find((p) => p.id === wire?.sourceHandle);
        return <p key={r.id}>{r.name} · {r.type} {source && port ? "← " + source.name + "." + port.name : "needs a connection."}</p>;
      })}
      <p>result · Boolean</p>
      <p>Edit the shared test in Conditions. Each use keeps its own connections.</p>
    </>
  );
}
