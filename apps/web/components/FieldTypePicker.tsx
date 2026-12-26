import type { Diagram } from "@wanderlust/contracts";
import type { FieldType, PlainType } from "@wanderlust/contracts/diagram";
import type { Row } from "../lib/diagram";
import { PRIMITIVES, mapType, matchChoices, setFieldType } from "../lib/field-types";

type Change = (fn: (row: Row, doc: Diagram) => void) => void;
const cards = (doc: Diagram, kind: "enum" | "entity") => doc.cards.filter((c) => c.kind === kind);

export function TypeSelect({ doc, type, words = "", label, map, many, change }: {
  doc: Diagram; type?: FieldType; words?: string; label: string; map?: boolean; /** What a condition is given can be many of an entity: whether this is. */ many?: boolean; change: (kind: string, id: string) => void;
}) {
  const primitive = PRIMITIVES.find((p) => p === (type?.kind === "primitive" ? type.name : type ? "" : words));
  const value = type?.kind === "map" ? "map:" : type?.kind === "oneOf" || type?.kind === "condition" ? type.kind + ":" : type && type.kind !== "primitive" ? (many ? "many" : type.kind) + ":" + type.id : primitive ? "primitive:" + primitive : "";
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
      {PRIMITIVES.map((p) => <option key={p} value={"primitive:" + p}>{p}</option>)}
      {map && <option value="map:" disabled={!cards(doc, "enum").length}>{cards(doc, "enum").length ? "Map" : "Map (add an enum for its keys first)"}</option>}
      {map && <option value="oneOf:" disabled={cards(doc, "entity").length < 2}>One of…</option>}
      {map && <option value="condition:">Condition</option>}
      {group("enum", "Enums")}
      {group("entity", "Entities")}
      {many !== undefined && cards(doc, "entity").length > 0 && <optgroup label="Many">
        {cards(doc, "entity").map((c) => <option key={c.id} value={"many:" + c.id}>Many {c.name || "Untitled"}</option>)}
      </optgroup>}
    </select>
  );
}
export const typeFrom = (kind: string, id: string) => (kind === "primitive" ? { kind, name: id } : { kind, id }) as PlainType;

export function FieldTypePicker({ doc, row, label, change }: { doc: Diagram; row: Row; label: string; change: Change }) {
  return <TypeSelect doc={doc} type={row.fieldType} words={row.type} label={label} map change={(kind, id) => change((r, d) =>
    setFieldType(d, r, kind === "map" ? mapType(d, cards(d, "enum")[0].id, { kind: "primitive", name: "Integer" }) : kind === "oneOf" ? { kind, of: [] } : kind === "condition" ? { kind, inputs: [] } : typeFrom(kind, id)))} />;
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
        {matches.map((m) => <option key={m.id} value={m.id}>{holds}’s {m.name}</option>)}
      </select></label>}
  </>;
}

/** The entities a field can hold one of, added and taken away one at a time. */
export function OneOfParts({ doc, row, change }: { doc: Diagram; row: Row; change: Change }) {
  const t = row.fieldType;
  if (t?.kind !== "oneOf") return null;
  const set = (of: string[]) => change((r, d) => setFieldType(d, r, { kind: "oneOf", of }));
  const named = (id: string) => doc.cards.find((c) => c.id === id)?.name ?? "";
  return <>
    {t.of.map((id) => <div key={id} className="sg-choice"><span>{named(id)}</span>
      <button type="button" className="nodrag" aria-label={`${row.name} can't be ${named(id)}`} onClick={() => set(t.of.filter((x) => x !== id))}>×</button></div>)}
    <div className="sg-choice"><select className="nodrag nopan" aria-label={"Add a choice · " + row.name} value="" onChange={(e) => set([...t.of, e.target.value])}>
      <option value="" disabled>{t.of.length < 2 ? "Choose at least two…" : "Add another…"}</option>
      {cards(doc, "entity").filter((c) => !t.of.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name || "Untitled"}</option>)}
    </select></div>
  </>;
}
