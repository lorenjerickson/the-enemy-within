/**
 * What's seen and heard on a level, in every system because the engine draws it and plays it: an Effect has a name, and says
 * what it blocks and what it's blocked by. An Audio Effect and a Visual Effect are kinds of it (Loren, 2026-12-31). A visual
 * one is made of layers, each of many of one plain shape that moves and fades: none of them means anything by itself.
 * One is named once, by the system's designer or by a world's GM, and whatever has it has that very one, not a copy.
 */
import { type FxNumber, SHAPES } from "./effect-fields.ts";
import { type Card, maker, plainType, type Reads, type Row } from "./made-built-in.ts";

export type Shown = "effect" | "audioEffect" | "visualEffect" | "effectLayer" | "effectType" | "layerShape";
export const SHOWN_NAMES: Record<Shown, string> = { effect: "Effect", audioEffect: "Audio Effect", visualEffect: "Visual Effect", effectLayer: "Effect Layer", effectType: "Effect Type", layerShape: "Layer Shape" };
const number = (id: FxNumber, starts: number): Reads => ({ id, name: id, is: plainType("Number"), marks: { fx: id }, starts: { "": starts } });
const yesNo = (id: "loops" | "glows" | "middle", name: string, starts: boolean): Reads => ({ id, name, is: plainType("Boolean"), marks: { fx: id }, starts: { "": starts } });

export function putEffects(cards: Card[], world: Card, ...how: [at: { x: number; y: number }, taken: (name: string) => boolean, mine: (c: Card) => boolean]) {
  const { get, read, list } = maker(cards, ...how), types = cards.find((c) => c.app === "blockingType")!;
  const effect = get("effect", SHOWN_NAMES.effect).card, audio = get("audioEffect", SHOWN_NAMES.audioEffect, {}, effect).card, visual = get("visualEffect", SHOWN_NAMES.visualEffect, {}, effect).card, layer = get("effectLayer", SHOWN_NAMES.effectLayer, { template: true }).card;
  // Whatever has an effect has that one, so that changing it changes it everywhere.
  for (const c of cards) if (c === effect || c === audio || c === visual) delete c.template;
  /** An enum the engine knows each value of. */
  const known = (is: "effectType" | "layerShape", values: readonly string[]) => {
    const e = get(is, SHOWN_NAMES[is], { kind: "enum" }).card;
    for (const name of values) { const had = e.rows.find((r) => r.name.trim().toLowerCase() === name); if (had) had.app = true; else e.rows.push({ id: `${e.id}-${name.replace(" ", "-")}`, group: "Values", name, type: "", app: true } as Row); }
    return { of: { type: e.name, fieldType: { kind: "enum", id: e.id } }, row: (name: string) => e.rows.find((r) => r.name.trim().toLowerCase() === name)!.id };
  };
  const kinds = known("effectType", ["visual", "audio"]), shapes = known("layerShape", SHAPES);
  read(effect, { id: "name", name: "name", is: plainType("Text"), marks: { fx: "name" } });
  read(effect, { id: "type", name: "type", is: kinds.of, had: /./, marks: { fx: "type" } });
  // Which of the two it is says so, unless the designer already had.
  const type = effect.rows.find((r) => r.app && r.fx === "type")!.id;
  for (const [c, is] of [[audio, "audio"], [visual, "visual"]] as const) c.values = { ...c.values, [type]: kinds.row(is) };
  const by = { type: `Map of ${types.name} to Boolean`, fieldType: { kind: "map", key: types.id, value: { kind: "primitive", name: "Boolean" } } }, none = Object.fromEntries(types.rows.map((r) => ["/" + r.id, false]));
  for (const id of ["blockedBy", "blocks"] as const) read(effect, { id, name: id, is: by, marks: { fx: id }, starts: none });
  read(audio, { id: "media", name: "media", is: plainType("Media"), had: /./, marks: { fx: "media" } });
  for (const f of [yesNo("loops", "loops", true), number("volume", 0.8), number("fallOff", 0.5)]) read(audio, f);
  for (const f of [number("intensity", 1), number("fallOff", 0.4)]) read(visual, f);
  read(layer, { id: "shape", name: "shape", is: shapes.of, marks: { fx: "shape" }, starts: { "": shapes.row("soft dot") } });
  read(layer, { id: "colors", name: "colors", is: { type: "List of Color", fieldType: { kind: "list", of: { kind: "primitive", name: "Color" } } }, marks: { fx: "colors" } });
  for (const f of [number("amount", 30), number("life", 1), number("sizeAtStart", 0.5), number("sizeAtEnd", 1), number("opacityAtStart", 0.6), number("opacityAtEnd", 0), number("speed", 1), number("direction", 0), number("spread", 360), number("drag", 0), number("spin", 0), number("variation", 0.4), yesNo("glows", "glows", false), yesNo("middle", "startsInTheMiddle", false)]) read(layer, f);
  list(visual, "layers", layer, { fx: "layers" });
  list(world, "effects", effect, { fx: "effects" });
  // A hazard has any of them, and some of those cause its harm: that reaches as far as they do (Loren, 2027-01-01).
  const hazard = cards.find((c) => c.app === "hazard")!;
  list(hazard, "effects", effect, { fx: "effects" });
  list(hazard, "harmfulEffects", effect, { fx: "harmful" });
}
/** What a hazard was stopped by and blocked itself, before its effects said so. What the designer's rules still read stays, as a field of their own. */
export function dropBlocking(cards: Card[], rest: object) {
  const hazard = cards.find((c) => c.app === "hazard")!;
  for (const r of hazard.rows.filter((r) => r.app && (r.stopsArea || r.ground))) {
    if (JSON.stringify([rest, cards.map((c) => ({ ...c, values: {}, rows: c.rows.filter((x) => x !== r) }))]).includes(r.id)) { delete r.app; delete r.stopsArea; delete r.ground; continue; }
    hazard.rows.splice(hazard.rows.indexOf(r), 1);
    for (const c of cards) if (c.values) c.values = Object.fromEntries(Object.entries(c.values).filter(([k]) => k !== r.id && !k.startsWith(r.id + "/")));
  }
}
