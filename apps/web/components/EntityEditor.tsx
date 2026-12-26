import { Fragment, type ReactNode, useEffect, useState } from "react";
import type { Diagram } from "@wanderlust/contracts";
import { type Card, eventUsers, inherited, partsOf, type Part, type Row, renameEvent, row, setParts } from "../lib/diagram";
import { type ConditionShape, matchUsers, newInput, PRIMITIVES, setFieldType, typeWords } from "../lib/field-types";
import { FieldTypePicker, MapParts, OneOfParts, typeFrom, TypeSelect } from "./FieldTypePicker";

/** The longest type name that fits beside a name on a node; a longer one goes under it. */
const SHORT = 9;
type Edit = (fn: (c: Card, d: Diagram) => void) => void;

/** A name typed on the node: it changes when they leave it or press Enter, so what's half typed is never anyone's name. */
export function NameInput({ value, label, change, clean = (s) => s }: { value: string; label: string; change: (name: string) => void; clean?: (s: string) => string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const done = () => { const name = clean(text).trim(); if (name && name !== value) change(name); else setText(value); };
  return <input className="nodrag nopan" aria-label={label} value={text} maxLength={60} onChange={(e) => setText(e.target.value)} onBlur={done}
    onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setText(value); }} />;
}

function PartType({ doc, part, label, change }: { doc: Diagram; part: Part; label: string; change: (type: string) => void }) {
  const names = (kind: string) => doc.cards.filter((c) => c.kind === kind).map((c) => c.name);
  const known: string[] = [...PRIMITIVES, ...names("enum"), ...names("entity")];
  const group = (kind: string, title: string) => names(kind).length > 0 && <optgroup label={title}>{names(kind).map((n) => <option key={n}>{n}</option>)}</optgroup>;
  return (
    <select className="nodrag nopan" aria-label={label} value={part.type} onChange={(e) => change(e.target.value)}>
      {!known.includes(part.type) && <option value={part.type} disabled>{part.type || "Choose a type"}</option>}
      {PRIMITIVES.map((p) => <option key={p}>{p}</option>)}
      {group("enum", "Enums")}
      {group("entity", "Entities")}
    </select>
  );
}

/** What a condition in this field is given. The condition itself comes with each thing that has the field. */
function ConditionParts({ doc, row, say, change }: { doc: Diagram; row: Row; say: (words: string) => void; change: (fn: (r: Row, d: Diagram) => void) => void }) {
  const t = row.fieldType;
  if (t?.kind !== "condition") return null;
  const set = (inputs: ConditionShape["inputs"]) => change((r, d) => setFieldType(d, r, { kind: "condition", inputs }));
  return <>
    {t.inputs.map((x) => {
      const to = (next: Partial<typeof x>) => set(t.inputs.map((y) => (y === x ? { ...x, ...next } : y)));
      return <div key={x.id} className={"sg-edit-row sg-part" + (typeWords(doc, x.type).length + (x.many ? 5 : 0) > SHORT ? " sg-long" : "")}>
        <NameInput label={row.name + " is given · " + x.name} value={x.name} change={(name) => (t.inputs.some((y) => y !== x && y.name.toLowerCase() === name.toLowerCase()) ? say(`${row.name} is already given ${name}.`) : to({ name }))} />
        <TypeSelect doc={doc} type={x.type} many={!!x.many} label={row.name + " type · " + x.name} change={(kind, id) => to({ type: typeFrom(kind === "many" ? "entity" : kind, id), many: kind === "many" ? true : undefined })} />
        <button type="button" className="nodrag" aria-label={"Stop giving " + x.name} onClick={() => set(t.inputs.filter((y) => y !== x))}>×</button>
      </div>;
    })}
    {t.inputs.length < 8 && <button type="button" className="nodrag sg-part" aria-label={"Add an input · " + row.name} onClick={() => set([...t.inputs, newInput(t.inputs)])}>＋ Add input</button>}
  </>;
}

/** An entity's fields, or its events and what each carries, changed on its own node. */
export function EntityRows({ card, group, doc, edit, say, port }: { card: Card; group: "Fields" | "Publishes"; doc: Diagram; edit: Edit; say: (words: string) => void; port: (r: Row) => ReactNode }) {
  const at = (c: Card, id: string) => c.rows.find((r) => r.id === id)!;
  const rows = card.rows.filter((r) => r.group === group);
  const remove = (r: Row) => {
    const users = group === "Publishes" ? eventUsers(doc, r.id) : matchUsers(doc, r.id);
    if (users.length) return say(`${r.name} is used by ${users.join(" and ")}, so it can't be removed.`);
    edit((c) => { c.rows = c.rows.filter((x) => x.id !== r.id); });
  };
  const parts = (r: Row, next: Part[]) => edit((c, d) => setParts(d, at(c, r.id), next));
  const free = (name: string, taken: string[]) => { let n = name; for (let i = 2; taken.includes(n); i++) n = name + " " + i; return n; };
  return (
    <div className="sg-edit">
      {rows.map((r) => (
        <Fragment key={r.id}>
          <div className={"sg-edit-row" + (group === "Fields" && !["map", "oneOf", "condition"].includes(r.fieldType?.kind ?? "") && r.type.length > SHORT ? " sg-long" : "")}>
            <NameInput label={(group === "Fields" ? "Field name · " : "Event name · ") + r.name} value={r.name} change={(name) => edit((c, d) => (group === "Fields" ? void (at(c, r.id).name = name) : renameEvent(d, at(c, r.id), name)))} />
            {group === "Fields" && <FieldTypePicker doc={doc} row={r} label={"Field type · " + r.name} change={(fn) => {
              const users = matchUsers(doc, r.id);
              if (users.length) return say(`${users.join(" and ")} matches its key to ${r.name}, so its type can't change. Choose another match there first.`);
              edit((c, d) => fn(at(c, r.id), d));
            }} />}
            <button type="button" className="nodrag" aria-label={"Remove " + r.name} onClick={() => remove(r)}>×</button>
            {port(r)}
          </div>
          {group === "Fields" && <MapParts doc={doc} row={r} change={(fn) => edit((c, d) => fn(at(c, r.id), d))} />}
          {group === "Fields" && <OneOfParts doc={doc} row={r} change={(fn) => edit((c, d) => fn(at(c, r.id), d))} />}
          {group === "Fields" && <ConditionParts doc={doc} row={r} say={say} change={(fn) => edit((c, d) => fn(at(c, r.id), d))} />}
          {group === "Publishes" && <>
            {partsOf(r).map((p, i, all) => (
              <div key={i} className={"sg-edit-row sg-part" + (p.type.length > SHORT ? " sg-long" : "")}>
                <NameInput label={r.name + " carries · " + p.name} value={p.name} clean={(s) => s.replace(/[:,]/g, "")} change={(name) => parts(r, all.map((x, n) => (n === i ? { ...x, name } : x)))} />
                <PartType doc={doc} part={p} label={r.name + " type · " + p.name} change={(type) => parts(r, all.map((x, n) => (n === i ? { ...x, type } : x)))} />
                <button type="button" className="nodrag" aria-label={"Stop carrying " + p.name} onClick={() => parts(r, all.filter((_, n) => n !== i))}>×</button>
              </div>
            ))}
            <button type="button" className="nodrag sg-part" onClick={() => parts(r, [...partsOf(r), { name: free("value", partsOf(r).map((p) => p.name)), type: "Integer" }])}>＋ Carries</button>
          </>}
        </Fragment>
      ))}
      <button type="button" className="nodrag" onClick={() => edit((c) => c.rows.push(row(group, free(group === "Fields" ? "field" : "Something happened", [...rows, ...inherited(doc, card).map((x) => x.r)].map((r) => r.name)), group === "Fields" ? "Integer" : "")))}>
        ＋ {group === "Fields" ? "Add field" : "Add event"}
      </button>
    </div>
  );
}
