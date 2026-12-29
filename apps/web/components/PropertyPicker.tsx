import { alphabetical } from "@wanderlust/contracts";
import type { Diagram } from "@wanderlust/contracts";
import { type Card, row } from "../lib/diagram";
import { choiceFor, propertyChoices, propertySource, samePath } from "../lib/properties";

export function PropertyPicker({ card, doc, edit }: {
  card: Card;
  doc: Diagram;
  edit: (fn: (c: Card, d: Diagram) => void) => void;
}) {
  const { root, source, port } = propertySource(doc, card);
  const choices = alphabetical(propertyChoices(doc, card), (o) => o.label);
  const outputs = card.rows.filter((r) => r.group === "Outputs");
  const unresolved = outputs.filter((r) => !choiceFor(r, choices));
  function remove(id: string) {
    edit((c) => { c.rows = c.rows.filter((r) => r.id !== id); });
  }
  return (
    <div className="sg-properties">
      <small>Source</small>
      {!port ? <p>Connect an entity output such as Handler self to the source input.</p> :
        <p>{source.name} · {port.name} → {root?.name || port.type}</p>}
      {port && !root && <p>Choose an output that identifies one entity. A collection or ambiguous type cannot be read.</p>}
      {root && <small>Output properties</small>}
      {root && !choices.length && <p>No fields available.</p>}
      {choices.map((o) => {
        const selected = outputs.find((r) => samePath(choiceFor(r, choices)?.path, o.path));
        return (
          <label key={JSON.stringify(o.path)}>
            <input type="checkbox" checked={!!selected} onChange={() => {
              if (selected) remove(selected.id);
              else edit((c) => c.rows.push({ ...row("Outputs", o.name, o.type), property: o.path }));
            }} />
            <span>{o.label} <b>{o.type}</b></span>
          </label>
        );
      })}
      {!!unresolved.length && <p>Previous outputs without a known property are kept until removed.</p>}
      {unresolved.map((r) => (
        <button key={r.id} onClick={() => remove(r.id)}>Remove {r.name} · {r.type}</button>
      ))}
    </div>
  );
}
