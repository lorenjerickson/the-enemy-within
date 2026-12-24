import type { Diagram } from "@wanderlust/contracts";
import type { Row } from "../lib/diagram";
import { PRIMITIVES, setFieldType } from "../lib/field-types";

const words = { Integer: "Integer (number)", Text: "Text", Boolean: "Boolean (yes or no)" };

export function FieldTypePicker({ doc, row, label, change }: {
  doc: Diagram; row: Row; label: string; change: (fn: (row: Row, doc: Diagram) => void) => void;
}) {
  const t = row.fieldType;
  const primitive = PRIMITIVES.find((p) => p === (t?.kind === "primitive" ? t.name : t ? "" : row.type));
  const value = t && t.kind !== "primitive" ? t.kind + ":" + t.id : primitive ? "primitive:" + primitive : "";
  const group = (kind: "enum" | "entity", title: string) => {
    const cards = doc.cards.filter((c) => c.kind === kind);
    return cards.length > 0 && <optgroup label={title}>
      {cards.map((c) => <option key={c.id} value={kind + ":" + c.id}>{c.name || "Untitled"}</option>)}
    </optgroup>;
  };
  return (
    <select aria-label={label} value={value} onChange={(e) => {
      const at = e.target.value.indexOf(":"), kind = e.target.value.slice(0, at), id = e.target.value.slice(at + 1);
      change((r, d) => setFieldType(d, r, kind === "primitive"
        ? { kind, name: id as (typeof PRIMITIVES)[number] } : { kind: kind as "enum" | "entity", id }));
    }}>
      {/* A type typed before the picker stays as written until another is chosen. */}
      {!value && <option value="" disabled>{row.type || "Choose a type"}</option>}
      {PRIMITIVES.map((p) => <option key={p} value={"primitive:" + p}>{words[p]}</option>)}
      {group("enum", "Enums")}
      {group("entity", "Entities")}
    </select>
  );
}
