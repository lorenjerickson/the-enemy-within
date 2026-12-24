import type { ConditionView, Diagram } from "@wanderlust/contracts";
import type { Card } from "../lib/diagram";
import { logic } from "../lib/conditions";
import { ConditionRows } from "./ConditionEditor";

export function ConditionInfo({ card, doc, condition, open }: { card: Card; doc: Diagram; condition?: ConditionView; open: () => void }) {
  if (card.filterBy === "condition" || (card.conditionId && card.rows.length === 2))
    return <p>Legacy list filter. Select its Filter to upgrade a compatible loop.</p>;
  if (card.filterBy === "item") return (
    <>
      <small>Filter one Creature</small>
      <p>Connect For each.current to item and to the Condition’s creature. Connect the Condition’s result to condition. Any Condition about a creature works here.</p>
      <p>True forwards the same Creature through passed. False skips the remaining steps for this item and advances the loop.</p>
    </>
  );
  const def = doc.conditions?.find((d) => d.id === card.conditionId);
  return (
    <>
      <strong>{condition?.name ?? def?.name ?? card.name}</strong>
      <small>Inside</small>
      {condition ? <><ConditionRows rows={condition.rows} /><button onClick={open}>Open condition</button></> : <p>{def ? logic(def) : "Save the diagram to see this condition."}</p>}
      <small>This use</small>
      {card.rows.filter((r) => r.group === "Inputs").map((r) => {
        const wire = doc.wires.find((w) => w.target === card.id && w.targetHandle === r.id);
        const source = doc.cards.find((c) => c.id === wire?.source);
        const port = source?.rows.find((p) => p.id === wire?.sourceHandle);
        return <p key={r.id}>{r.name} · {r.type} {source && port ? "← " + source.name + "." + port.name : "needs a connection."}</p>;
      })}
      <p>result · Boolean</p>
      <p>Changing the condition changes every use of it. Each use keeps its own connections.</p>
    </>
  );
}
