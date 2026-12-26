/**
 * The canvas's enums are the system's own lists (Loren, 2026-12-24: one source). A diagram's enum card names a list and
 * draws its values; saving the diagram writes the lists and the drawing into one bundle, checked whole, or neither.
 */
import type { Bundle } from "./interpreter.ts";
import { EDITABLE_LISTS, attributesOf, domainOf, durationsOf, listName, listUsers, listValues } from "./designer.ts";

type Row = { id: string; name: string; type: string; group: string; fieldType?: { kind: string; id?: string } };
type Card = { id: string; name: string; kind: string; list?: string; condition?: string; rows: Row[] };
export type Drawing = { cards: Card[] };
export type ListDef = { name?: string; mine?: boolean; values?: unknown };
export type Listed = { lists?: Record<string, ListDef> };

export const listsIn = (b: Bundle) => ((b as Listed).lists ?? {});
export const isMine = (b: Bundle, id: string) => !!listsIn(b)[id]?.mine;
export const canChange = (b: Bundle, id: string) => isMine(b, id) || EDITABLE_LISTS.includes(id);
export const plain = (s: string) => s.trim().toLowerCase();

/** Every list of plain values, as an enum: the ones a designer changes say what uses each value. */
export function enumsOf(b: Bundle) {
  const ids = Object.keys(listsIn(b));
  return ids.filter((id) => (id === "attribute" || listValues(b, id).length > 0 || isMine(b, id))).map((id) => {
    const editable = canChange(b, id);
    const values = id === "attribute" ? attributesOf(b) : id === "durationUnit" ? durationsOf(b) : listValues(b, id);
    return { id, name: listsIn(b)[id]?.name ?? listName(id), mine: isMine(b, id), editable,
      values: values.map((value) => ({ value, users: editable ? listUsers(b, id, value) : [] })) };
  });
}

/** The drawing with each enum card showing its list as it is now. A value keeps its row, so nothing pointing to it is lost. */
export function drawEnums<D extends Drawing>(b: Bundle, diagram: D): D {
  if (!diagram.cards.some((c) => c.kind === "enum")) return diagram;
  const lists = new Map(enumsOf(b).map((e) => [e.id, e]));
  const names = new Map<string, string>();
  const drawn = diagram.cards.map((c) => {
    const list = c.kind === "enum" && c.list ? lists.get(c.list) : undefined;
    if (!list) return c;
    names.set(c.id, list.name);
    const rows = list.values.map(({ value }) => {
      const old = c.rows.find((r) => plain(r.name) === value.toLowerCase());
      return old ? { ...old, name: value } : { id: `${c.id}:${value}`, group: "Values", name: value, type: "" };
    });
    return { ...c, name: list.name, rows };
  });
  const cards = drawn.map((c) => ({ ...c, rows: c.rows.map((r) => {
    const name = r.fieldType?.kind === "enum" ? names.get(r.fieldType.id ?? "") : undefined;
    return name === undefined || name === r.type ? r : { ...r, type: name };
  }) }));
  return { ...diagram, cards };
}
