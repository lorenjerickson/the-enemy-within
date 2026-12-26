import type { ReactNode } from "react";
import type { Diagram } from "@wanderlust/contracts";
import type { Card, Row } from "../lib/diagram";
import { newInput } from "../lib/domain-conditions";
import { setFieldType } from "../lib/field-types";
import { NameInput, SHORT } from "./EntityEditor";
import { typeFrom, TypeSelect } from "./FieldTypePicker";

/** What a condition is given, changed on its own node. */
export function ConditionInputs({ card, doc, edit, say, port }: {
  card: Card; doc: Diagram; edit: (fn: (c: Card, d: Diagram) => void) => void; say: (words: string) => void; port: (r: Row) => ReactNode;
}) {
  const at = (c: Card, id: string) => c.rows.find((r) => r.id === id)!;
  return (
    <div className="sg-edit">
      {card.rows.map((r) => {
        const many = r.type.endsWith("[]");
        return (
          <div key={r.id} className={"sg-edit-row" + (r.type.length > SHORT || many ? " sg-long" : "")}>
            <NameInput label={"Input name · " + r.name} value={r.name} change={(name) => (card.rows.some((x) => x !== r && x.name.toLowerCase() === name.toLowerCase()) ? say(`${card.name} already has an input called ${name}.`) : edit((c) => { at(c, r.id).name = name; }))} />
            <TypeSelect doc={doc} type={r.fieldType} words={r.type} many={many} label={"Input type · " + r.name} change={(kind, id) => edit((c, d) => {
              const row = at(c, r.id);
              setFieldType(d, row, typeFrom(kind === "many" ? "entity" : kind, id));
              if (kind === "many") row.type += "[]";
            })} />
            <button type="button" className="nodrag" aria-label={"Remove " + r.name} onClick={() => edit((c) => { c.rows = c.rows.filter((x) => x.id !== r.id); })}>×</button>
            {port(r)}
          </div>
        );
      })}
      {card.rows.length < 8 && <button type="button" className="nodrag" onClick={() => edit((c) => c.rows.push(newInput(c)))}>＋ Add input</button>}
    </div>
  );
}
