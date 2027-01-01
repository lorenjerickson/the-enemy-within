import assert from "node:assert/strict";
import test from "node:test";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import { scratchBundle } from "../src/system/designer.ts";
import { withDiagram } from "../src/system/enums.ts";
import { blanksOf, cantFill, filledIn, type Held, LIBRARY, LIVES, worldLists } from "../src/system/held-by-world.ts";
import { libraryOf, libraryProblems } from "../src/system/library.ts";
import { withBuiltIns } from "../src/system/platform.ts";
import { copiesFor, isTemplate } from "../src/system/templates.ts";

type Row = { id: string; name: string; group: string; type: string; fx?: string; fieldType?: object; app?: true };
type Card = { id: string; name: string; kind: string; app?: string; kindOf?: string; template?: boolean; values?: Record<string, unknown>; position: { x: number; y: number }; rows: Row[] };
const drawing = (cards: Card[] = []) => withBuiltIns({ version: 1, cards, wires: [] } as { cards: Card[] });
const saved = (d: object, from: object = scratchBundle("s1", "Test", (turnOfTheCentury as never as { system: { requiresPlatform: never } }).system.requiresPlatform, "imperial")) => withDiagram(from as never, d as never);
const the = (d: { cards: Card[] }, app: string) => d.cards.find((c) => c.app === app)!, row = (d: { cards: Card[] }, app: string, fx: string) => the(d, app).rows.find((r) => r.fx === fx)!.id;
const value = (d: { cards: Card[] }, app: string, name: string) => the(d, app).rows.find((r) => r.name === name)!.id;
const made = (d: { cards: Card[] }) => ({ media: [{ id: "0190c8c7-bed9-73d0-a1c2-6b05035b7a3a", name: "creak.mp3", contentType: "audio/mpeg" }], things: [
  { id: "fire", is: "app-visualEffect", values: { [row(d, "effect", "name")]: "Green fire", [row(d, "effect", "blockedBy") + "/" + value(d, "blockingType", "movement")]: true, [row(d, "visualEffect", "layers")]: ["l1"] } },
  { id: "l1", is: "app-effectLayer", values: { [row(d, "effectLayer", "shape")]: value(d, "layerShape", "soft dot"), [row(d, "effectLayer", "colors")]: ["#22cc44"], [row(d, "effectLayer", "amount")]: 240 } },
  { id: "creak", is: "app-audioEffect", values: { [row(d, "effect", "name")]: "Creaking", [row(d, "audioEffect", "media")]: "0190c8c7-bed9-73d0-a1c2-6b05035b7a3a", [row(d, "audioEffect", "volume")]: 0.6 } },
] });

test("every system has effects: an audio and a visual one are each a kind of Effect, that's had and not copied", () => {
  const d = drawing(), r = saved(d);
  assert.ok(r.ok, JSON.stringify(r));
  assert.deepEqual([the(d, "audioEffect").kindOf, the(d, "visualEffect").kindOf], ["app-effect", "app-effect"]);
  assert.deepEqual(worldLists(r.bundle).find((l) => l.label === "Effects")?.can.map((c) => c.name), ["Effect", "Audio Effect", "Visual Effect"]);
  assert.deepEqual(["app-visualEffect", "app-effectLayer"].map((k) => isTemplate(r.bundle, k)), [false, true]);
  const starts = (k: string) => Object.fromEntries(blanksOf(r.bundle, k).map((b) => [b.fx, b.starts]));
  assert.deepEqual([starts("app-audioEffect").type, starts("app-audioEffect").volume, starts("app-audioEffect").loops, starts("app-visualEffect").type, starts("app-effectLayer").shape], ["audio", 0.8, true, "visual", "soft dot"]);
  assert.deepEqual(starts("app-visualEffect").blocks, { movement: false, vision: false, hearing: false, smell: false, light: false });
  assert.equal(cantFill(r.bundle, "app-audioEffect", { volume: 2 }), "Volume has to be from 0 to 1.");
});
test("one the designer had drawn is that one, and isn't copied any more", () => {
  const at = { x: 0, y: 0 }, mine = drawing([{ id: "mine", name: "Effect", kind: "entity", template: true, position: at, rows: [{ id: "n", name: "name", group: "Fields", type: "Text", fieldType: { kind: "primitive", name: "Text" } }] }, { id: "aud", name: "Audio Effect", kind: "entity", kindOf: "mine", position: at, rows: [] }]);
  assert.deepEqual([the(mine, "effect").id, the(mine, "effect").template, the(mine, "audioEffect").id, the(mine, "visualEffect").kindOf], ["mine", undefined, "aud", "mine"]);
  assert.equal(JSON.stringify(withBuiltIns(mine)), JSON.stringify(mine), "opening it again changes nothing");
});
test("what a system comes with is there for its worlds, by the keys its fields are read by", () => {
  const d = drawing(), r = saved({ ...d, library: made(d) });
  assert.ok(r.ok, JSON.stringify(r));
  const held = libraryOf(r.bundle), by = new Map(held.map((h) => [h.id, h]));
  assert.deepEqual([by.get("fire")!.in, by.get("l1")!.in, by.get("0190c8c7-bed9-73d0-a1c2-6b05035b7a3a")!.in], ["effects", LIVES, LIBRARY]);
  assert.deepEqual(by.get("fire")!.values, { name: "Green fire", blockedBy: { movement: true }, layers: ["l1"] });
  assert.deepEqual(by.get("l1")!.values, { shape: "soft dot", colors: ["#22cc44"], amount: 240 });
});
test("a world's copy of one has layers of its own", () => {
  const d = drawing(), r = saved({ ...d, library: made(d) });
  assert.ok(r.ok);
  const held: Held[] = libraryOf(r.bundle), { values, copies } = copiesFor(r.bundle, held, { id: "", in: "effects", is: "app-visualEffect", values: held[0]!.values });
  assert.deepEqual([copies.map((c) => [c.from, c.values.amount]), values.layers], [[["l1", 240]], ["copy:0"]]);
});
test("a field can start as one the system comes with, and then has that very one", () => {
  const d = drawing(), type = { kind: "entity", id: "app-effect" }, field = (id: string, fieldType: object, type: string): Row => ({ id, name: id, group: "Fields", type, fieldType });
  const torch: Card = { id: "torch", name: "Torch", kind: "entity", position: { x: 0, y: 0 }, rows: [field("looks", type, "Effect"), field("more", { kind: "list", of: type }, "List of Effect")], values: { looks: "fire", "more/1": "creak" } };
  const r = saved({ ...d, cards: [...d.cards, torch], library: made(d) });
  assert.ok(r.ok, JSON.stringify(r));
  assert.deepEqual(filledIn(r.bundle, "torch", {}, libraryOf(r.bundle)), { looks: "fire", more: ["creak"] });
  assert.deepEqual(filledIn(r.bundle, "torch", { looks: null, more: [] }, libraryOf(r.bundle)), { looks: null, more: [] });
  const gone = saved({ ...d, cards: [...d.cards, torch], library: { ...made(d), things: [] } });
  assert.ok(gone.ok && filledIn(gone.bundle, "torch", {}, libraryOf(gone.bundle)).looks === null, "nothing, when it has gone");
});
test("an effect that can't be as it says is refused by name", () => {
  const d = drawing(), lib = made(d);
  lib.things[2]!.values[row(d, "audioEffect", "volume")] = 4;
  const r = saved({ ...d, library: lib });
  assert.deepEqual(r.ok && libraryProblems(r.bundle), ["Creaking: Volume has to be from 0 to 1."]);
});
test("a hazard has effects, and which of them cause its harm, in place of blocking of its own; what a rule still reads stays as the designer's", () => {
  const yes = (d: { cards: Card[] }) => ({ type: "Map of Blocking Type to Boolean", fieldType: { kind: "map", key: the(d, "blockingType").id, value: { kind: "primitive", name: "Boolean" } } });
  const d = drawing(), hazard = (x: { cards: Card[] }) => the(x, "hazard").rows.map((r) => [r.name, r.fx, r.app]);
  assert.deepEqual(hazard(d), [["name", undefined, true], ["area", undefined, true], ["triggers", undefined, true], ["effects", "effects", true], ["harmfulEffects", "harmful", true]]);
  const old = structuredClone(d), h = the(old, "hazard");
  h.rows = [...h.rows.filter((r) => !r.fx), { id: "by", name: "blockedBy", group: "Fields", ...yes(d), app: true, stopsArea: true } as Row, { id: "stops", name: "blocks", group: "Fields", ...yes(d), app: true, ground: true } as Row];
  h.values = { ["stops/" + value(d, "blockingType", "light")]: true };
  const now = withBuiltIns(old);
  assert.deepEqual([hazard(now).map((r) => r[0]), the(now, "hazard").values], [["name", "area", "triggers", "effects", "harmfulEffects"], {}]);
  assert.equal(JSON.stringify(withBuiltIns(now)), JSON.stringify(now));
  const read = withBuiltIns({ ...old, wires: [{ id: "w", source: h.id, sourceHandle: "stops", target: "x", targetHandle: "y" }] } as never) as { cards: Card[] };
  assert.deepEqual(hazard(read).filter((r) => String(r[0]).startsWith("block")), [["blocks", undefined, undefined]]);
  assert.equal(JSON.stringify(withBuiltIns(read)), JSON.stringify(read));
  assert.ok(saved(now).ok);
});
