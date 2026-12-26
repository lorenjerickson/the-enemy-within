import type { ConditionView, Diagram, FilterView, FormulaView } from "@wanderlust/contracts";
import type { Card } from "../lib/diagram";
import { logic } from "../lib/conditions";

export function ConditionRows({ rows }: { rows: ConditionView["rows"] }) {
  return <ul className="sg-test-rows">{rows.map((r, i) => <li key={i} style={{ paddingLeft: r.depth * 14 }}>{r.text}</li>)}</ul>;
}
export function ConditionInfo({ card, doc, condition, open }: { card: Card; doc: Diagram; condition?: ConditionView | FilterView | FormulaView; open: () => void }) {
  if (card.filterBy === "condition" || (card.conditionId && card.rows.length === 2))
    return <p>Legacy list filter. Select its Filter to upgrade a compatible loop.</p>;
  if (card.filterBy === "item") return (
    <>
      <small>Filter one Creature</small>
      <p>Connect For each.current to item and to the Condition’s creature. Connect the Condition’s result to condition. Any Condition about a creature works here.</p>
      <p>True forwards the same Creature through passed. False skips the remaining steps for this item and advances the loop.</p>
    </>
  );
  const noun = card.filter ? "filter" : card.formula ? "formula" : "condition";
  const def = doc.conditions?.find((d) => d.id === card.conditionId);
  return (
    <>
      <strong>{condition?.name ?? def?.name ?? card.name}</strong>
      <small>Inside</small>
      {condition ? <><ConditionRows rows={condition.rows} /><button onClick={open}>Open {noun}</button></> : <p>{def ? logic(def) : "Save the diagram to see this " + noun + "."}</p>}
      <small>This use</small>
      {card.rows.filter((r) => r.group === "Inputs").map((r) => {
        const wire = doc.wires.find((w) => w.target === card.id && w.targetHandle === r.id);
        const source = doc.cards.find((c) => c.id === wire?.source);
        const port = source?.rows.find((p) => p.id === wire?.sourceHandle);
        return <p key={r.id}>{r.name} · {r.type} {source && port ? "← " + source.name + "." + port.name : "needs a connection."}</p>;
      })}
      {card.rows.filter((r) => r.group === "Outputs").map((r) => <p key={r.id}>{r.name} · {r.type}</p>)}
      {card.filter && <p>{card.rows.some((r) => r.name === "matches") ? "Connect matches to For each to take them one at a time." : "Gives one match, or nothing."}</p>}
      <p>Changing the {noun} changes every use of it. Each use keeps its own connections.</p>
    </>
  );
}
