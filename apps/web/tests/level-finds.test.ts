import assert from "node:assert/strict";
import { test } from "node:test";
import type { HeldBlank, HeldList, HeldThing } from "@wanderlust/contracts";
import { boardOf } from "../lib/level-board";
import { calledFind, findsOf, revealedBy } from "../lib/level-finds";

const blank = (key: string, type: HeldBlank["type"], more: Partial<HeldBlank> = {}): HeldBlank => ({ key, label: key, type, holds: "", from: [], of: [], choices: [], many: false, keys: null, starts: null, ...more });
const name = blank("name", "text"), said = blank("description", "pick", { of: ["words"], find: "description" });
const can: HeldList["can"] = [{ id: "level", name: "Level", onMap: false, blanks: [blank("picture", "media", { place: "picture" }), blank("placements", "pick", { of: ["spot"], many: true, place: "placed" })] },
  { id: "spot", name: "Placement", onMap: false, blanks: [blank("thing", "pick", { of: ["item", "loot", "clue"], find: "thing" }), blank("position", "position", { find: "position" })] },
  { id: "words", name: "Disclosed Description", onMap: false, blanks: [blank("public", "text", { find: "public" }), blank("private", "text", { find: "private" })] },
  { id: "item", name: "Item", onMap: false, find: "item", blanks: [name, said, blank("weight", "number")] }, { id: "clue", name: "Discovery", onMap: false, find: "discovery", blanks: [name, said] },
  { id: "loot", name: "Loot", onMap: false, find: "loot", blanks: [blank("value", "number", { find: "value" }), blank("type", "choice", { choices: ["copper", "gold"], find: "type" }), said] }];
const t = (id: string, is: string, values = {}, more = {}) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [], ...more }) as HeldList["things"][number];
const inn = t("Inn", "level", { placements: ["p1", "p2", "p3", "gone"] }), attic = t("Attic", "level", { placements: ["p4"] });
const things = [inn, attic, t("p1", "spot", { thing: "c1", position: { x: 1, y: 2 } }), t("c1", "clue", { name: " Scratches ", description: "w1" }), t("w1", "words", { public: "Marks." }), t("p2", "spot", { thing: "s2", position: { x: 3, y: 4 } }), t("s2", "item", { name: "Sword 2" }, { template: true, source: { id: "Sword", name: "Sword" } }),
  t("p3", "spot", { thing: "g1", position: { x: 5, y: 6 } }), t("g1", "loot", { value: 40, type: "gold" }), t("p4", "spot", { thing: "Crown", position: { x: 0, y: 0 } })];
const lists: HeldList[] = [{ key: "items", label: "Items", can: [can[3]!], things: [t("Sword", "item", { name: "Sword" }, { in: "items", template: true }), t("Crown", "item", { name: "Crown" }, { in: "items" })] }, { key: "*", label: "", can, things }];

test("what there is to find is where its placement is, by its name or how much it is, with what's said about it", () => {
  const f = findsOf(lists, can, inn)!, kind = (is: string) => f.kinds.find((k) => k.is === is);
  assert.deepEqual(f.here.map((x) => [x.key, calledFind(kind(x.is), x.values), x.at, x.says]), [["p1", "Scratches", { x: 1, y: 2 }, { public: "Marks." }], ["p2", "Sword 2", { x: 3, y: 4 }, {}], ["p3", "40 gold", { x: 5, y: 6 }, {}]]);
  assert.deepEqual([calledFind(kind("clue"), {}), calledFind(kind("loot"), {}), calledFind(kind("loot"), { value: 0 })], ["Discovery", "Loot", "0 loot"]);
  assert.deepEqual(f.kinds.map((k) => [k.sort, k.words!.parts.map((p) => p.find), k.more]), [["discovery", ["public", "private"], false], ["item", ["public", "private"], true], ["loot", ["public", "private"], false]]);
});
test("only the world's own items can be put down, and one there's only one of says where it is", () => {
  assert.deepEqual(findsOf(lists, can, inn)!.items.map((o) => [o.name, o.copies, o.on?.name ?? null]), [["Crown", false, "Attic"], ["Sword", true, null]]);
  assert.equal(findsOf(lists, can.map((c) => ({ ...c, blanks: c.blanks.map(({ find: _, ...b }) => b) })), inn), null);
});
test("a level's page leaves them to the map", () => {
  const b = boardOf(lists, can, inn);
  assert.deepEqual([b.drawn, b.tools, b.placed.map((p) => [p.thing.id, p.found])], [["placements", "picture"], [], [["p1", true], ["p2", true], ["p3", true]]]);
});
test("a discovery has what it grants, each with who it goes to, and none of it is on the map", () => {
  const more: HeldList["can"] = [{ ...can.find((c) => c.id === "clue")!, blanks: [name, said, blank("gifts", "pick", { of: ["gift"], many: true, find: "grants" })] }, { id: "gift", name: "Grant", onMap: false, blanks: [blank("granted", "pick", { of: ["item", "lore", "bonus"], find: "granted" }), blank("recipient", "choice", { choices: ["party"], find: "recipient" }), blank("whose", "text", { find: "target", targets: [{ type: "attribute", which: [{ value: "attributes/strength", label: "Strength" }], later: false }] })] },
    { id: "lore", name: "Knowledge", onMap: false, find: "knowledge", blanks: [blank("title", "text", { find: "title" }), blank("veracity", "choice", { choices: ["truth"], find: "veracity" }), said] }, { id: "bonus", name: "Modifier", onMap: false, find: "modifier", blanks: [blank("value", "number", { find: "value" }), blank("type", "choice", { choices: ["strength"], find: "type" }), blank("source", "pick")] }], now = [...can.filter((c) => c.id !== "clue"), ...more];
  const its = [t("g2", "gift", { granted: "k1", recipient: "party" }), t("k1", "lore", { title: "The tunnel", description: "w2" }), t("w2", "words", { private: "Watched." }), t("g3", "gift", { granted: "Crown", recipient: null, whose: "attributes/strength" }), t("c1", "clue", { name: "Scratches", gifts: ["g2", "g3", "gone"] })];
  const f = findsOf([lists[0]!, { ...lists[1]!, things: [...things.filter((x) => x.id !== "c1" && x.id !== "p4"), ...its] }], now, inn)!, kind = (is: string) => f.kinds.find((k) => k.is === is);
  assert.deepEqual(f.here.map((x) => [x.key, x.in, x.to, calledFind(kind(x.is), x.values), x.says]).slice(0, 3), [["p1", undefined, undefined, "Scratches", {}], ["g2", "p1", "party", "The tunnel", { private: "Watched." }], ["g3", "p1", null, "Crown", {}]]);
  assert.deepEqual([kind("clue")!.grants, f.kinds.map((k) => [k.is, k.placed, k.more]), f.items.map((o) => [o.name, o.on?.name ?? null])], [{ key: "gifts", to: "recipient", target: "whose", targets: [{ type: "attribute", which: [{ value: "attributes/strength", label: "Strength" }], later: false }], of: ["item", "lore", "bonus"] }, [["clue", true, false], ["item", true, true], ["loot", true, false], ["lore", false, false], ["bonus", false, true]], [["Crown", "c1"], ["Sword", null]]]);
  assert.deepEqual(f.here.map((x) => x.target).slice(0, 3), [undefined, null, "attributes/strength"]);
  const called = (v: Record<string, string | number | null>, which?: string) => calledFind(kind("bonus"), v, which);
  assert.deepEqual([called({ value: 2, type: "attribute" }, "Strength"), called({ value: 2, type: "attribute" }), called({ value: -1, type: null }), called({})], ["+2 Strength", "+2 Attribute", "−1", "Modifier"]);
});
test("a discovery says what reveals it, and to whom: whenever the game master says, until there's more; and one can be in an item", () => {
  const how = [blank("sets", "pick", { of: ["snare"], find: "trigger" }), blank("once", "choice", { choices: ["taken", "used"], find: "when" }), blank("whom", "choice", { starts: "party", find: "audience" })];
  const more = [...can.map((c) => (c.id === "clue" ? { ...c, blanks: [...c.blanks, ...how] } : c.id === "item" ? { ...c, blanks: [...c.blanks, blank("holds", "pick", { many: true, of: ["clue"], find: "discoveries" })] } : c)), { id: "snare", name: "Snare", onMap: false, blanks: [name] }];
  const k = findsOf(lists, more, inn)!.kinds.find((x) => x.is === "clue")!, says = (values: Record<string, string>, carried: boolean, trigger: boolean) => Object.values(revealedBy(k.reveal!, values, { carried, trigger }));
  assert.deepEqual([k.more, findsOf(lists, can, inn)!.kinds[0]!.reveal, findsOf(lists, more, inn)!.parts], [false, null, { snare: [name] }]);
  assert.deepEqual([says({}, false, false), says({ whom: "visible range" }, false, true), says({ once: "used" }, true, false), says({ whom: "anyone" }, true, false)], [["GM’s discretion", "To the party"], ["Proximity", "To those within visible range"], ["When it’s used", "To the party"], ["GM’s discretion", "To anyone"]]);
  // What's on the level, with what sets one off and what's in another, each in its own.
  const things = lists.flatMap((l) => l.things), here = findsOf(lists, more, inn)!.here, clue = here.find((f) => f.is === "clue" && !f.in)!, item = here.find((f) => f.is === "item" && !f.in)!;
  const loose = (id: string, is: string, values: HeldThing["values"]): HeldThing => ({ id, in: "*", is, what: "", name: "", revision: 1, values, onMaps: [] }), swap = (t: HeldThing) => (t.id === clue.thing!.id ? { ...t, values: { ...t.values, sets: "s1" } } : t.id === item.thing!.id ? { ...t, values: { ...t.values, holds: ["d9"] } } : t);
  assert.ok(things.length);
  const all = findsOf([...lists.map((l) => ({ ...l, things: l.things.map(swap) })), { key: "*", label: "", can: [], things: [loose("s1", "snare", { name: "Road" }), loose("d9", "clue", { name: "Ferry", sets: null })] }], more, inn)!.here;
  assert.deepEqual(all.filter((f) => f.as === "trigger" || f.as === "carried").map((f) => [f.key, f.as, f.in, f.placement]), [["s1", "trigger", clue.key, null], ["d9", "carried", item.key, null]].sort((a, b) => all.findIndex((f) => f.key === a[0]) - all.findIndex((f) => f.key === b[0])));
});
test("what gives a discovery away is a trigger and an effect, as many as it has", () => {
  const more: HeldList["can"] = [...can.map((c) => (c.id === "clue" ? { ...c, blanks: [...c.blanks, blank("cues", "pick", { of: ["cue"], many: true, find: "cues" })] } : c)),
    { id: "cue", name: "Cue", onMap: false, blanks: [blank("trigger", "pick", { of: ["snare"], find: "trigger" }), blank("effect", "pick", { of: ["sound"], find: "effect" })] }, { id: "snare", name: "Trigger", onMap: false, blanks: [name] }];
  const its = [...things.filter((x) => x.id !== "c1"), t("c1", "clue", { name: "Scratches", cues: ["q1", "q2"] }), t("q1", "cue", { trigger: "s1", effect: "creak" }), t("q2", "cue", { effect: "creak" }), t("s1", "snare", { name: "Board" })];
  const f = findsOf([lists[0]!, { key: "*", label: "", can: more, things: its }], more, inn)!, k = f.kinds.find((x) => x.is === "clue")!;
  assert.deepEqual([k.cues!.key, k.cues!.is, k.cues!.trigger.of, k.cues!.effect.key, k.more], ["cues", "cue", ["snare"], "effect", false]);
  assert.deepEqual(f.here.filter((x) => x.in).map((x) => [x.key, x.as, x.in]), [["q1", "cue", "p1"], ["s1", "trigger", "q1"], ["q2", "cue", "p1"]]);
  assert.deepEqual(Object.keys(f.parts), ["cue", "snare"]);
});
