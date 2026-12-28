import { Fragment, type ReactNode, useEffect, useState } from "react";
import type { Diagram } from "@wanderlust/contracts";
import { canBeGrantor, canBeInUse, type Card, COMES, comesOf, onAMap, eventUsers, inherited, lengths, partsOf, type Part, type Row, renameEvent, row, needsArea, setComes, setParts, startFields } from "../lib/diagram";
import { matchUsers, ONE_OF_POSITION, PRIMITIVES } from "../lib/field-types";
import { actionEventOf, ofAction } from "@wanderlust/contracts/diagram";
import { oneOfWords } from "@wanderlust/engine/system/maps";
import { ChoiceRows, FieldTypePicker, ListParts, MapParts, OneOfParts } from "./FieldTypePicker";

/** The longest type name that fits beside a name on a node; a longer one goes under it. */
const SHORT = 9;
/** And the longest name that fits beside a type. */
const SHORT_NAME = 13;
const isList = (type: string) => type.endsWith("[]");
type Edit = (fn: (c: Card, d: Diagram) => void) => void;

/** A name typed on the node: it changes when they leave it or press Enter, so what's half typed is never anyone's name. */
export function NameInput({ value, label, change, clean = (s) => s }: { value: string; label: string; change: (name: string) => void; clean?: (s: string) => string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const done = () => { const name = clean(text).trim(); if (name && name !== value) change(name); else setText(value); };
  return <input className="nodrag nopan" aria-label={label} value={text} maxLength={60} onChange={(e) => setText(e.target.value)} onBlur={done}
    onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setText(value); }} />;
}

/** What an event carries, by the word for it. A list is chosen first, then what it's of. */
function PartType({ doc, type, label, list, change }: { doc: Diagram; type: string; label: string; list?: boolean; change: (type: string) => void }) {
  const names = (kind: string) => doc.cards.filter((c) => c.kind === kind).map((c) => c.name);
  const known: string[] = [...PRIMITIVES, ...names("enum"), ...names("entity")];
  const group = (kind: string, title: string) => names(kind).length > 0 && <optgroup label={title}>{names(kind).map((n) => <option key={n}>{n}</option>)}</optgroup>;
  return (
    <select className="nodrag nopan" aria-label={label} value={list && isList(type) ? "[]" : list && oneOfWords(type) ? "One of" : type} onChange={(e) => change(e.target.value === "[]" ? "Text[]" : e.target.value)}>
      {!known.includes(type) && !(list && (isList(type) || oneOfWords(type))) && <option value={type} disabled>{type || "Choose a type"}</option>}
      {PRIMITIVES.map((p) => <option key={p}>{p}</option>)}
      {list && <option value="[]">List of…</option>}
      {list && <option value="One of" disabled={!names("entity").length}>One of…</option>}
      {group("enum", "Enums")}
      {group("entity", "Entities")}
    </select>
  );
}

/** What an entity starts with; for an action, what it is before anyone chooses it: what's left open is asked for then. */
export function StartValues({ card, doc, editing, edit }: { card: Card; doc: Diagram; editing: boolean; edit: Edit }) {
  const action = !!actionEventOf(doc.cards, card), fields = startFields(doc, card).filter((f) => action || editing || f.own !== undefined || f.from);
  if (!fields.length) return null;
  const set = (key: string, v?: number | string | boolean) => edit((c) => { const { [key]: _, ...rest } = c.values ?? {}; c.values = v === undefined ? rest : { ...rest, [key]: v }; });
  return (
    <section className="sg-values">
      <small>{action ? "When it’s chosen" : "Starts with"}</small>
      {fields.map(({ key, name, typed, choices, own, from, words }) => {
        const open = from ?? (action ? "asked for" : "nothing"), label = action ? "What " + name + " is" : "What " + name + " starts as";
        return (
          <label key={key} className="sg-value"><span>{name}</span>
            {!editing || !typed ? <b className={own === undefined ? "sg-open-value" : ""}>{own === undefined ? open : words(own)}</b>
              : choices || typed === "Boolean" ? <select className="nodrag nopan" aria-label={label} value={own === undefined ? "" : String(own)} onChange={(e) => set(key, e.target.value === "" ? undefined : choices ? e.target.value : e.target.value === "true")}>
                <option value="">{open}</option>
                {choices ? choices.map((v) => <option key={v.id} value={v.id}>{v.name}</option>) : <><option value="true">Yes</option><option value="false">No</option></>}
              </select>
              : <ValueInput label={label} open={open} value={own === undefined ? "" : String(own)} change={(t) => { const n = Number(t); if (!t) set(key); else if (typed !== "Number") set(key, t); else if (Number.isFinite(n)) set(key, n); }} />}
          </label>
        );
      })}
    </section>
  );
}
function ValueInput({ value, label, open, change }: { value: string; label: string; open: string; change: (text: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return <input className="nodrag nopan" aria-label={label} placeholder={open} value={text} maxLength={200} onChange={(e) => setText(e.target.value)} onBlur={() => { if (text.trim() !== value) change(text.trim()); }}
    onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setText(value); }} />;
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
          <div className={"sg-edit-row" + (group === "Fields" && (r.name.length > SHORT_NAME || (!["map", "oneOf", "list"].includes(r.fieldType?.kind ?? "") && r.type.length > SHORT)) ? " sg-long" : "")}>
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
          {group === "Fields" && <ListParts doc={doc} row={r} change={(fn) => edit((c, d) => fn(at(c, r.id), d))} />}
          {group === "Fields" && <OneOfParts doc={doc} row={r} change={(fn) => edit((c, d) => fn(at(c, r.id), d))} />}
          {group === "Fields" && canBeInUse(r) && <label className="sg-check sg-part sg-in-use"><input type="checkbox" className="nodrag nopan" aria-label={"In use · " + r.name} checked={!!r.inUse}
            onChange={(e) => { const on = e.target.checked; edit((c) => { const x = at(c, r.id); if (on) x.inUse = true; else delete x.inUse; }); }} /> in use: grants its actions</label>}
          {canBeGrantor(doc, card, r) && <label className="sg-check sg-part sg-in-use"><input type="checkbox" className="nodrag nopan" aria-label={"What grants it · " + r.name} checked={!!r.grantor}
            onChange={(e) => { const on = e.target.checked; edit((c) => { const x = at(c, r.id); if (on) x.grantor = true; else delete x.grantor; }); }} /> what grants it: nobody is asked</label>}
          {group === "Publishes" && <>
            <label className="sg-map-part sg-part"><span>when</span>
              <select className="nodrag nopan" aria-label={"When it happens · " + r.name} value={r.comes ?? ""} onChange={(e) => { const comes = e.target.value as keyof typeof COMES | ""; edit((c, d) => setComes(d, c, at(c, r.id), comes || undefined)); }}>
                <option value="">A rule publishes it</option>
                {comesOf(doc, card, r).map((k) => <option key={k} value={k}>{COMES[k]}</option>)}
              </select></label>
            {needsArea(doc, card, r) && <p className="sg-muted">Say which areas {card.name} is: set “on a map” above to Hazards or Triggers.</p>}
            {r.comes === "encounter" && <p className="sg-muted">{onAMap(doc, card) ? `An encounter has its own entity now. Draw one, give it this event, and let ${card.name} handle it.` : "Each entity that handles this hears it once for every one of its own in the encounter: that one is its rule’s self."}</p>}
            {ofAction(r.comes) && <label className="sg-map-part sg-part"><span>at most</span>
              <select className="nodrag nopan" aria-label={"How many seconds it lasts at most · " + r.name} value={lengths(doc, card).some((f) => f.id === r.lasts) ? r.lasts : ""} onChange={(e) => { const lasts = e.target.value; edit((c) => { for (const x of c.rows) if (ofAction(x.comes)) x.lasts = lasts; }); }}>
                <option value="" disabled>{lengths(doc, card).length ? "Choose the field with its seconds" : "Add a Number field for its seconds"}</option>
                {lengths(doc, card).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select></label>}
            {partsOf(r).map((p, i, all) => (
              <Fragment key={i}><div className={"sg-edit-row sg-part" + (p.name.length > SHORT_NAME || (!isList(p.type) && !oneOfWords(p.type) && p.type.length > SHORT) ? " sg-long" : "")}>
                <NameInput label={r.name + " carries · " + p.name} value={p.name} clean={(s) => s.replace(/[:,]/g, "")} change={(name) => parts(r, all.map((x, n) => (n === i ? { ...x, name } : x)))} />
                <PartType doc={doc} type={p.type} list label={r.name + " type · " + p.name} change={(type) => parts(r, all.map((x, n) => (n === i ? { ...x, type } : x)))} />
                <button type="button" className="nodrag" aria-label={"Stop carrying " + p.name} onClick={() => parts(r, all.filter((_, n) => n !== i))}>×</button>
              </div>
              {isList(p.type) && <label className="sg-map-part sg-part"><span>of</span>
                <PartType doc={doc} type={p.type.slice(0, -2)} label={r.name + " list of · " + p.name} change={(of) => parts(r, all.map((x, n) => (n === i ? { ...x, type: of + "[]" } : x)))} /></label>}
              {oneOfWords(p.type) && <ChoiceRows of={oneOfWords(p.type)!.map((id) => ({ id, name: id }))} all={[ONE_OF_POSITION, ...doc.cards.filter((c) => c.kind === "entity")].map((c) => ({ id: c.name, name: c.name }))} label={p.name}
                set={(of) => parts(r, all.map((x, n) => (n === i ? { ...x, type: "One of " + of.join(", ") } : x)))} />}
              </Fragment>
            ))}
            <button type="button" className="nodrag sg-part" onClick={() => parts(r, [...partsOf(r), { name: free("value", partsOf(r).map((p) => p.name)), type: "Number" }])}>＋ Carries</button>
          </>}
        </Fragment>
      ))}
      <button type="button" className="nodrag" onClick={() => edit((c) => c.rows.push(row(group, free(group === "Fields" ? "field" : "Something happened", [...rows, ...inherited(doc, card).map((x) => x.r)].map((r) => r.name)), group === "Fields" ? "Number" : "")))}>
        ＋ {group === "Fields" ? "Add field" : "Add event"}
      </button>
    </div>
  );
}
