import { byName } from "@wanderlust/contracts";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import type { Diagram } from "@wanderlust/contracts";
import { canBeGrantor, canOpen, canStopArea, DOES_WORDS, EFFECT_WORDS, effectFor, effectValues, lightFor, LIGHT_WORDS, type Card, eventUsers, commandUsers, ruleFor, inherited, partsOf, type Part, type Row, renameEvent, row, setParts, startFields } from "../lib/diagram";
import { isAppRow, placeField } from "@wanderlust/engine/system/platform";
import { listWords, matchUsers, ONE_OF_POSITION, PRIMITIVES } from "../lib/field-types";
import { actionEventOf } from "@wanderlust/contracts/diagram";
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
  const done = () => { const name = clean(text).trim(); setText(value); if (name && name !== value) change(name); }; // a refused name goes back
  return <input className="nodrag nopan" aria-label={label} value={text} maxLength={60} onChange={(e) => setText(e.target.value)} onBlur={done}
    onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setText(value); }} />;
}

/** What an event carries, by the word for it. A list is chosen first, then what it's of. */
function PartType({ doc, type, label, list, change }: { doc: Diagram; type: string; label: string; list?: boolean; change: (type: string) => void }) {
  const names = (kind: string) => doc.cards.filter((c) => c.kind === kind && c.app !== "platform").map((c) => c.name).sort((a, b) => a.localeCompare(b));
  const known: string[] = [...PRIMITIVES, ...names("enum"), ...names("entity")];
  const group = (kind: string, title: string) => names(kind).length > 0 && <optgroup label={title}>{names(kind).map((n) => <option key={n}>{n}</option>)}</optgroup>;
  return (
    <select className="nodrag nopan" aria-label={label} value={list && isList(type) ? "[]" : list && oneOfWords(type) ? "One of" : type} onChange={(e) => change(e.target.value === "[]" ? "Text[]" : e.target.value)}>
      {!known.includes(type) && !(list && (isList(type) || oneOfWords(type))) && <option value={type} disabled>{type || "Choose a type"}</option>}
      {byName([...PRIMITIVES.map((name) => ({ value: name as string, name: name as string })), ...(list ? [{ value: "[]", name: "List of…" }, { value: "One of", name: "One of…" }] : [])])
        .map((o) => <option key={o.value} value={o.value} disabled={o.value === "One of" && !names("entity").length}>{o.name}</option>)}
      {group("enum", "Enums")}
      {group("entity", "Entities")}
    </select>
  );
}

/** What an entity starts with; for an action, what it is before anyone chooses it: what's left open is asked for then. */
export function StartValues({ card, doc, editing, edit, folded, fold }: { card: Card; doc: Diagram; editing: boolean; edit: Edit; folded: boolean; fold: () => void }) {
  const action = !!actionEventOf(doc.cards, card), fields = startFields(doc, card).filter((f) => action || editing || f.own !== undefined || f.from);
  if (!fields.length) return null;
  const set = (key: string, v?: number | string | boolean) => edit((c) => { const { [key]: _, ...rest } = c.values ?? {}; c.values = v === undefined ? rest : { ...rest, [key]: v }; });
  return (
    <section className="sg-values">
      <div className="sg-heading"><button type="button" className="nodrag nopan" aria-expanded={!folded} onKeyDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); fold(); }}>
        <span aria-hidden="true">{folded ? "▸" : "▾"}</span>{action ? "When it’s chosen" : "Starts with"} <span>{fields.length}</span></button></div>
      {!folded && fields.map(({ key, name, typed, choices, own, from, words }) => {
        const open = from ?? (action ? "asked for" : "nothing"), label = action ? "What " + name + " is" : "What " + name + " starts as";
        return (
          <label key={key} className="sg-value"><span>{name}</span>
            {!editing || !typed ? <b className={own === undefined ? "sg-open-value" : ""}>{own === undefined ? open : words(own)}</b>
              : choices || typed === "Boolean" ? <select className="nodrag nopan" aria-label={label} value={own === undefined ? "" : String(own)} onChange={(e) => set(key, e.target.value === "" ? undefined : choices ? e.target.value : e.target.value === "true")}>
                <option value="">{open}</option>
                {choices ? choices.map((v) => <option key={v.id} value={v.id}>{v.name}</option>) : <><option value="true">Yes</option><option value="false">No</option></>}
              </select>
              : typed === "Color" ? <ColorValue label={label} open={open} value={own === undefined ? "" : String(own)} change={(v) => set(key, v || undefined)} />
              : <ValueInput label={label} open={open} value={own === undefined ? "" : String(own)} change={(t) => { const n = Number(t); if (!t) set(key); else if (typed !== "Number") set(key, t); else if (Number.isFinite(n)) set(key, n); }} />}
          </label>
        );
      })}
    </section>
  );
}
/** A color on the node, changed once the picker is closed so that each shade on the way isn't a change of its own. */
function ColorValue({ value, label, open, change }: { value: string; label: string; open: string; change: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null), latest = useRef(change);
  latest.current = change;
  useEffect(() => { const el = ref.current!, done = () => latest.current(el.value); el.addEventListener("change", done); return () => el.removeEventListener("change", done); }, []);
  useEffect(() => { ref.current!.value = value || "#ffffff"; }, [value]);
  return <span className="sg-color"><input ref={ref} type="color" className="nodrag nopan" aria-label={label} defaultValue={value || "#ffffff"} />{value ? <button type="button" className="nodrag nopan" aria-label={"Clear " + label} onClick={() => change("")}>×</button> : <em>{open}</em>}</span>;
}
function ValueInput({ value, label, open, change }: { value: string; label: string; open: string; change: (text: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return <input className="nodrag nopan" aria-label={label} placeholder={open} value={text} maxLength={200} onChange={(e) => setText(e.target.value)} onBlur={() => { if (text.trim() !== value) change(text.trim()); }}
    onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setText(value); }} />;
}

/** What a field says about an effect on a light, and what each value of its enum does to one. */
function EffectParts({ doc, card, row, change }: { doc: Diagram; card: Card; row: Row; change: (fn: (r: Row, c: Card) => void) => void }) {
  const can = effectFor(doc, card, row);
  if (!can.length) return null;
  const set = (to?: Row["effect"]) => change((r, c) => { for (const x of c.rows) if (to && x.effect === to) { delete x.effect; delete x.does; } if (to) r.effect = to; else { delete r.effect; delete r.does; } });
  if (can.length > 1) return <label className="sg-part sg-in-use sg-effect"><span>on a light, it’s</span><select className="nodrag nopan" aria-label={"On a light · " + row.name} value={row.effect ?? ""} onChange={(e) => set(can.find((x) => x === e.target.value))}>
    <option value="">nothing</option>{can.map((x) => <option key={x} value={x}>{EFFECT_WORDS[x]}</option>)}</select></label>;
  const is = can[0]!;
  return <>
    <label className="sg-check sg-part sg-in-use"><input type="checkbox" className="nodrag nopan" aria-label={`${EFFECT_WORDS[is]} · ${row.name}`} checked={row.effect === is} onChange={(e) => set(e.target.checked ? is : undefined)} /> {EFFECT_WORDS[is]}</label>
    {row.effect === "does" && effectValues(doc, row).map((v) => <label key={v.id} className="sg-part sg-in-use sg-effect"><span>{v.name}</span><select className="nodrag nopan" aria-label={`What ${v.name} does · ${row.name}`} value={row.does?.[v.id] ?? ""} onChange={(e) => { const to = Object.keys(DOES_WORDS).find((x) => x === e.target.value) as keyof typeof DOES_WORDS | undefined; change((r) => { const { [v.id]: _, ...rest } = r.does ?? {}; r.does = to ? { ...rest, [v.id]: to } : rest; }); }}>
      <option value="">nothing yet</option>{Object.entries(DOES_WORDS).map(([id, words]) => <option key={id} value={id}>{words}</option>)}</select></label>)}
  </>;
}
/** What the engine reads a location's or a level's own fields for. */
const READS: Record<string, string> = { levels: "The engine finds its levels here.", picture: "The engine shows this as the level.", scale: "How far across the picture is. The engine measures by it." };
/** An entity's fields, or its events and what each carries, changed on its own node. */
export function EntityRows({ card, group, doc, edit, say, port, draw, drop }: { card: Card; group: "Fields" | "Publishes" | "Commands"; doc: Diagram; edit: Edit; say: (words: string) => void; port: (r: Row) => ReactNode; /** Opens what a command does, or takes it away with that. */ draw?: (id: string) => void; drop?: (id: string) => void }) {
  const at = (c: Card, id: string) => c.rows.find((r) => r.id === id)!;
  /** The row, now the designer's: the app no longer fills it in. */
  const own = (c: Card, id: string) => { const r = at(c, id); delete r.app; return r; };
  const rows = card.rows.filter((r) => r.group === group);
  const remove = (r: Row) => {
    const users = group === "Commands" ? commandUsers(doc, r.id) : group === "Publishes" ? eventUsers(doc, r.id) : matchUsers(doc, r.id);
    if (users.length) return say(`${r.name} is used by ${users.join(" and ")}, so it can't be removed.`);
    if (group === "Commands" && ruleFor(doc, r.id)) return drop?.(r.id);
    edit((c) => { c.rows = c.rows.filter((x) => x.id !== r.id); });
  };
  const parts = (r: Row, next: Part[]) => edit((c, d) => setParts(d, at(c, r.id), next));
  const free = (name: string, taken: string[]) => { let n = name; for (let i = 2; taken.includes(n); i++) n = name + " " + i; return n; };
  return (
    <div className="sg-edit">
      {rows.map((r) => (
        isAppRow(card, r) ? <div key={r.id} className="sg-edit-row sg-own"><b>{r.name}</b><span className="sg-muted">{listWords(r.type)}</span>{port(r)}<small className="sg-app-row">{group === "Fields" ? READS[placeField(card, r)!] ?? "The app fills this in." : "The app says when this happens."}</small></div> : <Fragment key={r.id}>
          <div className={"sg-edit-row" + (group === "Fields" && (r.name.length > SHORT_NAME || (!["map", "oneOf", "list"].includes(r.fieldType?.kind ?? "") && r.type.length > SHORT)) ? " sg-long" : "")}>
            <NameInput label={(group === "Fields" ? "Field name · " : group === "Commands" ? "Command name · " : "Event name · ") + r.name} value={r.name} change={(name) => edit((c, d) => (group === "Fields" ? void (own(c, r.id).name = name) : renameEvent(d, at(c, r.id), name)))} />
            {group === "Fields" && <FieldTypePicker doc={doc} row={r} label={"Field type · " + r.name} change={(fn) => {
              const users = matchUsers(doc, r.id);
              if (users.length) return say(`${users.join(" and ")} matches its key to ${r.name}, so its type can't change. Choose another match there first.`);
              edit((c, d) => fn(own(c, r.id), d));
            }} />}
            <button type="button" className="nodrag" aria-label={"Remove " + r.name} onClick={() => remove(r)}>×</button>
            {port(r)}
          </div>
          {group === "Fields" && <MapParts doc={doc} row={r} change={(fn) => edit((c, d) => fn(own(c, r.id), d))} />}
          {group === "Fields" && <ListParts doc={doc} row={r} change={(fn) => edit((c, d) => fn(own(c, r.id), d))} />}
          {group === "Fields" && <OneOfParts doc={doc} row={r} change={(fn) => edit((c, d) => fn(own(c, r.id), d))} />}
          {r.app && <small className="sg-app-row">The app fills this in. Change it and it’s yours.</small>}
          {canBeGrantor(doc, card, r) && <label className="sg-check sg-part sg-in-use"><input type="checkbox" className="nodrag nopan" aria-label={"What grants it · " + r.name} checked={!!r.grantor}
            onChange={(e) => { const on = e.target.checked; edit((c) => { const x = at(c, r.id); if (on) x.grantor = true; else delete x.grantor; }); }} /> what grants it: nobody is asked</label>}
          {canOpen(doc, card, r) && <label className="sg-check sg-part sg-in-use"><input type="checkbox" className="nodrag nopan" aria-label={"Opens its line · " + r.name} checked={!!r.opens}
            onChange={(e) => { const on = e.target.checked; edit((c) => { const x = at(c, r.id); if (on) x.opens = true; else delete x.opens; }); }} /> while it’s yes, its line is drawn open</label>}
          {canStopArea(doc, card, r) && <label className="sg-check sg-part sg-in-use"><input type="checkbox" className="nodrag nopan" aria-label={"What stops its area · " + r.name} checked={!!r.stopsArea}
            onChange={(e) => { const on = e.target.checked; edit((c) => { const x = at(c, r.id); if (on) x.stopsArea = true; else delete x.stopsArea; }); }} /> what stops its area</label>}
          {[lightFor(doc, card, r)].map((is) => is && <label key={is} className="sg-check sg-part sg-in-use"><input type="checkbox" className="nodrag nopan" aria-label={`${LIGHT_WORDS[is]} · ${r.name}`} checked={r.light === is}
            onChange={(e) => { const on = e.target.checked; edit((c) => { for (const x of c.rows) if (x.light === is) delete x.light; if (on) at(c, r.id).light = is; }); }} /> {LIGHT_WORDS[is]}</label>)}
          <EffectParts doc={doc} card={card} row={r} change={(fn) => edit((c) => fn(at(c, r.id), c))} />
          {group !== "Fields" && <>
            {partsOf(r).map((p, i, all) => (
              <Fragment key={i}><div className={"sg-edit-row sg-part" + (p.name.length > SHORT_NAME || (!isList(p.type) && !oneOfWords(p.type) && p.type.length > SHORT) ? " sg-long" : "")}>
                <NameInput label={r.name + " carries · " + p.name} value={p.name} clean={(s) => s.replace(/[:,]/g, "")} change={(name) => parts(r, all.map((x, n) => (n === i ? { ...x, name } : x)))} />
                <PartType doc={doc} type={p.type} list label={r.name + " type · " + p.name} change={(type) => parts(r, all.map((x, n) => (n === i ? { ...x, type } : x)))} />
                <button type="button" className="nodrag" aria-label={"Stop carrying " + p.name} onClick={() => parts(r, all.filter((_, n) => n !== i))}>×</button>
              </div>
              {isList(p.type) && <label className="sg-map-part sg-part"><span>of</span>
                <PartType doc={doc} type={p.type.slice(0, -2)} label={r.name + " list of · " + p.name} change={(of) => parts(r, all.map((x, n) => (n === i ? { ...x, type: of + "[]" } : x)))} /></label>}
              {oneOfWords(p.type) && <ChoiceRows of={oneOfWords(p.type)!.map((id) => ({ id, name: id }))} all={[ONE_OF_POSITION, ...doc.cards.filter((c) => c.kind === "entity" && c.app !== "platform")].map((c) => ({ id: c.name, name: c.name }))} label={p.name}
                set={(of) => parts(r, all.map((x, n) => (n === i ? { ...x, type: "One of " + of.join(", ") } : x)))} />}
              </Fragment>
            ))}
            <button type="button" className="nodrag sg-part" onClick={() => parts(r, [...partsOf(r), { name: free("value", partsOf(r).map((p) => p.name)), type: "Number" }])}>＋ Carries</button>
            {group === "Commands" && <button type="button" className="nodrag sg-part" onClick={(e) => { e.stopPropagation(); draw?.(r.id); }}>{ruleFor(doc, r.id) ? "Open what it does ↗" : "Draw what it does ↗"}</button>}
          </>}
        </Fragment>
      ))}
      <button type="button" className="nodrag" onClick={() => edit((c) => c.rows.push(row(group, free(group === "Fields" ? "field" : group === "Commands" ? "New command" : "Something happened", [...rows, ...inherited(doc, card).map((x) => x.r)].map((r) => r.name)), group === "Fields" ? "Number" : "")))}>
        ＋ {group === "Fields" ? "Add field" : group === "Commands" ? "Add command" : "Add event"}
      </button>
    </div>
  );
}
