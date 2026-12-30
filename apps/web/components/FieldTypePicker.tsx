import { byName } from "@wanderlust/contracts";
import type { Diagram } from "@wanderlust/contracts";
import type { FieldType, PlainType } from "@wanderlust/contracts/diagram";
import type { Row } from "../lib/diagram";
import { COLOR, MEDIA, ONE_OF_POSITION, PRIMITIVES, mapType, matchChoices, setFieldType } from "../lib/field-types";

type Change = (fn: (row: Row, doc: Diagram) => void) => void;
const cards = (doc: Diagram, kind: "enum" | "entity") => byName(doc.cards.filter((c) => c.kind === kind && c.app !== "platform"));

function TypeSelect({ doc, type, words = "", label, more = [], change }: {
  doc: Diagram; type?: FieldType; words?: string; label: string; /** The types that hold others, or a condition, where they can be chosen. */ more?: ("map" | "list" | "oneOf" | "condition")[]; change: (kind: string, id: string) => void;
}) {
  const plain = [...PRIMITIVES, COLOR, MEDIA], primitive = plain.find((p) => p === (type?.kind === "primitive" ? type.name : type ? "" : words));
  const value = type && "id" in type ? type.kind + ":" + type.id : type && type.kind !== "primitive" ? type.kind + ":" : primitive ? "primitive:" + primitive : "";
  const holder = (kind: (typeof more)[number]) => ({
    map: { name: cards(doc, "enum").length ? "Map" : "Map (add an enum for its keys first)", off: !cards(doc, "enum").length }, list: { name: "List of…", off: false },
    oneOf: { name: "One of…", off: !cards(doc, "entity").length }, condition: { name: "Condition", off: false },
  })[kind];
  const group = (kind: "enum" | "entity", title: string) => cards(doc, kind).length > 0 && <optgroup label={title}>
    {cards(doc, kind).map((c) => <option key={c.id} value={kind + ":" + c.id}>{c.name || "Untitled"}</option>)}
  </optgroup>;
  return (
    <select className="nodrag nopan" aria-label={label} value={value} onChange={(e) => {
      const at = e.target.value.indexOf(":");
      change(e.target.value.slice(0, at), e.target.value.slice(at + 1));
    }}>
      {/* A type typed before the picker stays as written until another is chosen. */}
      {!value && <option value="" disabled>{words || "Choose a type"}</option>}
      {byName([...plain.map((name) => ({ value: "primitive:" + name, name, off: false })), ...more.map((kind) => ({ value: kind + ":", ...holder(kind) }))])
        .map((o) => <option key={o.value} value={o.value} disabled={o.off}>{o.name}</option>)}
      {group("enum", "Enums")}
      {group("entity", "Entities")}
    </select>
  );
}
const typeFrom = (kind: string, id: string) => (kind === "primitive" ? { kind, name: id } : { kind, id }) as PlainType;

type Held = Extract<FieldType, { kind: "list" }>["of"];
const heldType = (kind: string, id: string): Held => (kind === "oneOf" ? { kind, of: [] } : kind === "condition" ? { kind } : typeFrom(kind, id));

export function FieldTypePicker({ doc, row, label, change }: { doc: Diagram; row: Row; label: string; change: Change }) {
  return <TypeSelect doc={doc} type={row.fieldType} words={row.type} label={label} more={["map", "list", "oneOf", "condition"]} change={(kind, id) => change((r, d) =>
    setFieldType(d, r, kind === "map" ? mapType(d, cards(d, "enum")[0].id, { kind: "primitive", name: "Number" }) : kind === "list" ? { kind, of: { kind: "primitive", name: "Text" } } : heldType(kind, id)))} />;
}

/** What a map is from and to, and which field of what it holds has to be the key it's under. */
export function MapParts({ doc, row, change }: { doc: Diagram; row: Row; change: Change }) {
  const t = row.fieldType;
  if (t?.kind !== "map") return null;
  const set = (key: string, value: PlainType) => change((r, d) => setFieldType(d, r, mapType(d, key, value)));
  const matches = matchChoices(doc, t.key, t.value), holds = t.value.kind === "entity" ? doc.cards.find((c) => c.id === (t.value as { id: string }).id)?.name : "";
  return <>
    <label className="sg-map-part"><span>of</span>
      <select className="nodrag nopan" aria-label={"Map key · " + row.name} value={t.key} onChange={(e) => set(e.target.value, t.value)}>
        {cards(doc, "enum").map((c) => <option key={c.id} value={c.id}>{c.name || "Untitled"}</option>)}
      </select></label>
    <label className="sg-map-part"><span>to</span>
      <TypeSelect doc={doc} type={t.value} label={"Map value · " + row.name} change={(kind, id) => set(t.key, typeFrom(kind, id))} /></label>
    {matches.length > 0 && <label className="sg-map-part"><span>match</span>
      <select className="nodrag nopan" aria-label={"Key must match · " + row.name} value={t.match ?? ""}
        onChange={(e) => { const match = e.target.value; change((r, d) => setFieldType(d, r, { kind: "map", key: t.key, value: t.value, ...(match ? { match } : {}) })); }}>
        <option value="">Nothing</option>
        {byName(matches).map((m) => <option key={m.id} value={m.id}>{holds}’s {m.name}</option>)}
      </select></label>}
  </>;
}

/** What a list is of. */
export function ListParts({ doc, row, change }: { doc: Diagram; row: Row; change: Change }) {
  const t = row.fieldType;
  return t?.kind === "list" && <label className="sg-map-part"><span>of</span>
    <TypeSelect doc={doc} type={t.of} label={"List of · " + row.name} more={["oneOf", "condition"]} change={(kind, id) => change((r, d) => setFieldType(d, r, { kind: "list", of: heldType(kind, id) }))} /></label>;
}

/** The entities a field can hold one of, added and taken away one at a time. */
export function OneOfParts({ doc, row, change }: { doc: Diagram; row: Row; change: Change }) {
  const list = row.fieldType?.kind === "list", t = row.fieldType?.kind === "list" ? row.fieldType.of : row.fieldType;
  if (t?.kind !== "oneOf") return null;
  const set = (of: string[]) => change((r, d) => setFieldType(d, r, list ? { kind: "list", of: { kind: "oneOf", of } } : { kind: "oneOf", of }));
  const named = (id: string) => doc.cards.find((c) => c.id === id)?.name ?? (id === ONE_OF_POSITION.id ? ONE_OF_POSITION.name : "");
  return <ChoiceRows of={t.of.map((id) => ({ id, name: named(id) }))} all={[ONE_OF_POSITION, ...cards(doc, "entity")]} label={row.name} set={set} />;
}

type Choice = { id: string; name: string };
export function ChoiceRows({ of, all, label, set }: { of: Choice[]; all: Choice[]; label: string; set: (of: string[]) => void }) {
  const ids = of.map((o) => o.id);
  return <>
    {byName(of).map((o) => <div key={o.id} className="sg-choice"><span>{o.name}</span>
      <button type="button" className="nodrag" aria-label={`${label} can't be ${o.name}`} onClick={() => set(ids.filter((x) => x !== o.id))}>×</button></div>)}
    <div className="sg-choice"><select className="nodrag nopan" aria-label={"Add a choice · " + label} value="" onChange={(e) => set([...ids, e.target.value])}>
      <option value="" disabled>{of.length < 2 ? "Choose at least two…" : "Add another…"}</option>
      {byName(all.filter((c) => !ids.includes(c.id))).map((c) => <option key={c.id} value={c.id}>{c.name || "Untitled"}</option>)}
    </select></div>
  </>;
}
