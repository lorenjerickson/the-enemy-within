/**
 * What's built on a level, what its ground is, what's a danger there and what sets that off, in every system because the engine draws them: what each blocks, and
 * what stops a hazard, are a yes or no for each Blocking Type, so that a line stops an area when both say yes to the same.
 * What they start as is how Loren modelled them (2026-12-29).
 */
import { type Card, holdsOne, maker, plainType, type Reads } from "./made-built-in.ts";

export type Built = "blockingType" | "mapStructure" | "door" | "window" | "wall" | "levelTransition" | "hazard" | "trigger" | "terrain";
export const STRUCTURE_NAMES: Record<Built, string> = { blockingType: "Blocking Type", mapStructure: "Map Structure", door: "Door", window: "Window", wall: "Wall", levelTransition: "Level Transition", hazard: "Hazard", trigger: "Trigger", terrain: "Terrain" };
export const STRUCTURE_KINDS = ["door", "window", "wall", "levelTransition"] as const;
export type Structure = (typeof STRUCTURE_KINDS)[number];
const BLOCKING = ["movement", "vision", "hearing", "smell", "light"];
const yesNo = (name: string, starts: boolean, more: Partial<Reads> = {}): Reads => ({ id: name, name, is: plainType("Boolean"), starts: { "": starts }, ...more });

export function putStructures(cards: Card[], level: Card, ...how: [at: { x: number; y: number }, taken: (name: string) => boolean, mine: (c: Card) => boolean]) {
  const { up, get, read, list } = maker(cards, ...how), types = get("blockingType", STRUCTURE_NAMES.blockingType, { kind: "enum" }).card;
  for (const name of BLOCKING) { const had = types.rows.find((r) => r.name.trim().toLowerCase() === name); if (had) had.app = true; else types.rows.push({ id: `${types.id}-${name}`, group: "Values", name, type: "", app: true }); }
  const each = (of: (name: string) => boolean) => Object.fromEntries(types.rows.map((r) => ["/" + r.id, of(r.name.trim().toLowerCase())]));
  const by = { type: `Map of ${types.name} to Boolean`, fieldType: { kind: "map", key: types.id, value: { kind: "primitive", name: "Boolean" } } };
  const made = get("mapStructure", STRUCTURE_NAMES.mapStructure, { template: true }).card;
  read(made, { id: "blocks", name: "blocks", is: by, had: /^blocking$/, starts: each(() => true) });
  const [door, window, wall, stairs] = STRUCTURE_KINDS.map((is) => get(is, STRUCTURE_NAMES[is as Built], {}, made)), hazard = get("hazard", STRUCTURE_NAMES.hazard).card, trigger = get("trigger", STRUCTURE_NAMES.trigger).card, terrain = get("terrain", STRUCTURE_NAMES.terrain).card;
  // Where each is: its own line, or what the designer gave it or what it's a kind of.
  for (const { card } of [door!, window!, wall!, stairs!]) if (card.rows.some((r) => r.app && r.fieldType?.name === "Line") || !up(card).some((c) => c.rows.some((r) => ["Line", "Area", "Position"].includes(r.fieldType?.name ?? "")))) read(card, { id: "line", name: "line", is: plainType("Line"), had: /./ });
    else { const own = card.rows.find((r) => r.fieldType?.name === "Line"); if (own) own.app = true; }
  for (const [{ card }, opens] of [[door!, true], [window!, false]] as const) for (const f of [yesNo("openable", opens), yesNo("open", false, { marks: { opens: true } }), yesNo("locked", false)]) read(card, f);
  const row = made.rows.find((r) => r.app && r.fieldType?.key === types.id);
  if (window!.made && row) window!.card.values = { ...window!.card.values, ...Object.fromEntries(Object.entries(each((n) => ["movement", "smell"].includes(n))).map(([k, v]) => [row.id + k, v])) };
  for (const name of ["from", "to"] as const) read(stairs!.card, { id: name, name, is: holdsOne(level), marks: { leads: name } });
  read(stairs!.card, yesNo("bidirectional", true, { marks: { leads: "both" } }));
  // Two dangers of one type are told apart by what they're called (Loren, 2026-12-30). A trigger is its hazard's, with an area of its own; what it does is the system's.
  for (const c of [hazard, trigger]) read(c, { id: "name", name: "name", is: plainType("Text") });
  read(hazard, { id: "area", name: "area", is: plainType("Area"), had: /./ });
  read(hazard, { id: "blockedBy", name: "blockedBy", is: by, marks: { stopsArea: true } });
  // It can be what stops something as well: smoke stops sight, a chasm stops movement (Loren, 2026-12-30).
  read(hazard, { id: "blocks", name: "blocks", is: by, had: /^blocking$/, marks: { ground: true }, starts: each(() => false) });
  list(hazard, "triggers", trigger);
  read(trigger, { id: "area", name: "area", is: plainType("Area"), had: /./ });
  // Ground stops nothing until it says so.
  read(terrain, { id: "name", name: "name", is: plainType("Text") });
  read(terrain, { id: "area", name: "area", is: plainType("Area"), had: /./ });
  read(terrain, { id: "blocks", name: "blocks", is: by, had: /^blocking$/, marks: { ground: true }, starts: each(() => false) });
  list(level, "structures", made); list(level, "hazards", hazard); list(level, "terrain", terrain);
}
