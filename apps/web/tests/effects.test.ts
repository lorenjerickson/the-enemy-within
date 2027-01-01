/** The effects' designer: a system's own, kept with its drawing, and a world's, among what it holds. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { Diagram, type HeldBlank, type HeldList } from "@wanderlust/contracts";
import { plainLayer, PRESETS } from "@wanderlust/vfx/visual-effect";
import { type Card, entity, prune, row, startFields, withOwn } from "../lib/diagram";
import { addLayerTo, addTo, blockersIn, blockersOf, changeIn, changeLayerIn, dropLayerFrom, effectsIn, effectsOf, freeName, heldValues, isEffects, LOOK, madeOf, playIn, removeFrom, startOf, startsWith } from "../lib/effects";

const of = (...cards: Card[]) => withOwn({ version: 1, cards, wires: [] } as unknown as Diagram);
const fire = { name: "Fire", kind: "visual" as const, layers: PRESETS[0]!.layers };
const the = (doc: Diagram, name: string) => effectsIn(doc).find((x) => x.name === name)!;

test("a system's effect is kept with its drawing as it was made, with its layers in order, and the drawing can be saved", () => {
  const doc = addTo(of(), fire, "f"), [f] = effectsIn(doc);
  assert.deepEqual([f!.id, f!.name, f!.kind, f!.layers.map(({ id: _, ...l }) => l)], ["f", "Fire", "visual", fire.layers]);
  assert.deepEqual([f!.intensity, f!.fallOff, f!.blocks, f!.blockedBy], [LOOK.visual.intensity, LOOK.visual.fallOff, [], []]);
  assert.deepEqual(Diagram.parse(JSON.parse(JSON.stringify(doc))).library, doc.library);
  assert.equal(effectsIn(of()).length, 0);
});

test("each part of one is changed by itself: what it blocks, its layers, and what one of those looks like", () => {
  const doc = addTo(of(), fire, "f"), [movement, , , , light] = blockersIn(doc), first = the(doc, "Fire").layers[0]!.id;
  let now = changeIn(changeIn(doc, "f", { name: "Green fire", intensity: 1.5 }), "f", { blocks: [light!.key], blockedBy: [movement!.key] });
  assert.deepEqual([the(now, "Green fire").blocks, the(now, "Green fire").blockedBy, the(now, "Green fire").intensity], [[light!.key], [movement!.key], 1.5]);
  now = changeIn(now, "f", { blocks: [] });
  assert.deepEqual(the(now, "Green fire").blocks, []);
  now = addLayerTo(changeLayerIn(now, first, { shape: "zigzag", colors: ["#00ff00"], glows: false }), "f", plainLayer(), "new");
  assert.deepEqual(the(now, "Green fire").layers.map((l) => [l.shape, l.colors[0]]), [["zigzag", "#00ff00"], ["dot", fire.layers[1]!.colors[0]], ["soft dot", "#ffffff"]]);
  now = dropLayerFrom(now, "f", first);
  assert.deepEqual([the(now, "Green fire").layers.length, now.library!.things.some((t) => t.id === first)], [2, false]);
  assert.equal(effectsIn(doc)[0]!.name, "Fire", "what it was isn't touched, so Undo has it");
});

test("a sound goes with the last effect that plays it", () => {
  const sound = { id: crypto.randomUUID(), name: "crackle.ogg", contentType: "audio/ogg" }, two = addTo(addTo(of(), { name: "A", kind: "audio", layers: [] }, "a"), { name: "B", kind: "audio", layers: [] }, "b");
  const both = playIn(playIn(two, "a", sound), "b", sound.id);
  assert.deepEqual([both.library!.media, effectsIn(both).map((x) => x.media)], [[sound], [sound.id, sound.id]]);
  assert.deepEqual([removeFrom(both, "a").library!.media, removeFrom(removeFrom(both, "a"), "b").library], [[sound], { media: [], things: [] }]);
});

test("a field that holds an Effect starts with one of the system's by name, one or several, and it's still there after an edit", () => {
  const first = of(), effect = first.cards.find((c) => c.app === "effect")!, visual = first.cards.find((c) => c.app === "visualEffect")!;
  const burns = { ...row("Fields", "burns", visual.name), fieldType: { kind: "entity", id: visual.id } } as never as Card["rows"][number], also = { ...row("Fields", "also", "List of Effect"), fieldType: { kind: "list", of: { kind: "entity", id: effect.id } } } as never as Card["rows"][number];
  const brazier = entity("Brazier", 0, 0, [burns, also]);
  first.cards.push(brazier);
  const doc = structuredClone(addTo(addTo(first, fire, "f"), { name: "Crackling", kind: "audio", layers: [] }, "c")), at = () => doc.cards.find((c) => c.name === "Brazier")!;
  const choices = (key: string) => startFields(doc, at()).find((f) => f.key === key)!.choices!.map((c) => c.name);
  assert.deepEqual([choices(burns.id), choices(also.id + "/1")], [["Fire"], ["Crackling", "Fire"]], "a visual one is only one that's seen, and an Effect of no name isn't one of them");
  at().values = { [burns.id]: "f", [also.id + "/1"]: "c" };
  prune(doc);
  assert.deepEqual([at().values, startsWith(doc, "f"), the(doc, "Fire").usedBy, startsWith(doc, "x")], [{ [burns.id]: "f", [also.id + "/1"]: "c" }, ["Brazier"], ["Brazier"], []]);
  assert.equal(startFields(doc, at()).find((f) => f.key === burns.id)!.words("f"), "Fire");
  prune(doc); doc.library = removeFrom(doc, "f").library!; prune(doc);
  assert.deepEqual(at().values, { [also.id + "/1"]: "c" });
});

test("what the app's own fields start as is still there after an edit", () => {
  const doc = structuredClone(of()), before = JSON.stringify(doc.cards.map((c) => [c.name, c.values]));
  assert.ok(doc.cards.find((c) => c.app === "light")!.values);
  prune(doc);
  assert.equal(JSON.stringify(doc.cards.map((c) => [c.name, c.values])), before);
});

const blank = (key: string, fx: HeldBlank["fx"], more: Partial<HeldBlank> = {}) => ({ key, fx, label: key, type: "number", of: [], choices: [], many: false, keys: null, starts: null, ...more }) as HeldBlank;
const words = ["movement", "light"], both = [blank("name", "name", { type: "text" }), blank("blocks", "blocks", { type: "yes-no", keys: words }), blank("blockedBy", "blockedBy", { type: "yes-no", keys: words }), blank("fallOff", "fallOff")];
const seen = { id: "V", name: "Visual Effect", onMap: false, blanks: [...both, blank("intensity", "intensity"), blank("layers", "layers", { type: "pick", many: true, of: ["L"] })] }, heard = { id: "A", name: "Audio Effect", onMap: false, blanks: [...both, blank("media", "media", { type: "media" }), blank("volume", "volume"), blank("loops", "loops", { type: "yes-no" })] };
const layer = { id: "L", name: "Effect Layer", onMap: false, blanks: [blank("shape", "shape", { type: "choice" }), blank("colors", "colors", { type: "text", many: true }), blank("amount", "amount")] };
const thing = (id: string, is: string, name: string, values: object, more = {}) => ({ id, in: "effects", is, what: "", name, revision: 1, values, onMaps: [], ...more });
const world = [{ key: "effects", label: "effects", can: [seen, heard], things: [thing("v", "V", "Fog", { intensity: 0.5, blocks: { movement: false, light: true }, layers: ["l2", "l1"] }), thing("a", "A", "Drip", { media: "m", loops: false }, { system: true })] }, { key: "*", label: "", can: [seen, heard, layer], things: [thing("l1", "L", "", { shape: "ring", colors: ["#ffffff"], amount: 3 }, { in: "*" }), thing("l2", "L", "", { shape: "shard", colors: [] }, { in: "*" })] }] as unknown as HeldList[];

test("a world's are read the same way, those its system comes with too, and what's changed is said by its fields", () => {
  const [fog, drip] = effectsOf(world, (id) => (id === "v" ? ["Cellar (effects)"] : []));
  assert.deepEqual([fog!.kind, fog!.intensity, fog!.fallOff, fog!.blocks, fog!.layers.map((l) => [l.id, l.shape, l.amount]), fog!.system, fog!.usedBy], ["visual", 0.5, 0.4, ["light"], [["l2", "shard", 30], ["l1", "ring", 3]], undefined, ["Cellar (effects)"]]);
  assert.deepEqual([drip!.kind, drip!.media, drip!.loops, drip!.system], ["audio", "m", false, true]);
  assert.deepEqual(blockersOf(world), [{ key: "movement", label: "movement" }, { key: "light", label: "light" }]);
  assert.deepEqual(heldValues(seen.blanks, { blocks: ["movement"], intensity: 2 }), { blocks: { movement: true, light: false }, intensity: 2 });
  assert.deepEqual(heldValues(heard.blanks, { media: "" }), { media: null });
  const made = madeOf(world, "visual")!;
  assert.deepEqual([made.list.key, made.is.id, made.layers!.key, made.layer!.id, isEffects(world[0]!), isEffects({ can: [layer] })], ["effects", "V", "layers", "L", true, false]);
  assert.deepEqual(heldValues(seen.blanks, startOf("visual", "Fog 2")), { name: "Fog 2", intensity: 1, fallOff: 0.4, blocks: { movement: false, light: false }, blockedBy: { movement: false, light: false } });
  assert.equal(freeName("fog", [{ name: "Fog" }, { name: "fog 2" }]), "fog 3");
});
