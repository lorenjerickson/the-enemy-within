/** A field that's a map from an enum to something, in a system drawn from nothing: stored, read by a condition, and kept to its keys in play. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSystem } from "@wanderlust/engine/system/interpreter";
import { setUp } from "./helpers.ts";

const at = { position: { x: 0, y: 0 } };
const field = (id: string, name: string, type: string, fieldType: object) => ({ id, group: "Fields", name, type, fieldType });
const int = (id: string, name: string) => field(id, name, "Integer", { kind: "primitive", name: "Integer" });
const slot = (id: string, name = "slotType") => field(id, name, "Equipment Slot Type", { kind: "enum", id: "slots" });
const link = (id: string, name: string, ref: string, type: string) => ({ id, group: "Relationships", name, ref, type });
const event = (id: string, name: string, type: string) => ({ id, group: "Publishes", name, type });
const entity = (id: string, name: string, rows: object[] = []) => ({ id, name, kind: "entity", ...at, rows });
const SLOTS = ["head", "neck", "shoulders", "arms", "chest", "hands", "waist", "finger", "legs", "feet", "back"];
const equipment = (more: object = { match: "i1" }) => field("map", "equipment", "Map of Equipment Slot Type to Item", { kind: "map", key: "slots", value: { kind: "entity", id: "item" }, ...more });
const model = ({ map = equipment() as object | null, item = [slot("i1")] as object[], slots = "Equipment Slot Type", without = "" } = {}) => ({ version: 1, wires: [], cards: [
  { id: "slots", name: slots, kind: "enum", ...at, rows: SLOTS.map((name) => ({ id: "v:" + name, group: "Values", name, type: "" })) },
  entity("item", "Item", item), entity("slot", "Equipment Slot", [slot("s1"), link("s2", "item", "item", "Item")]),
  entity("container", "Container", [int("k1", "capacity"), link("k2", "equipment Slot", "slot", "Equipment Slot[]")]), entity("equipment", "Equipment"),
  entity("creature", "Creature", [...(map ? [map] : []), link("c1", "attributes", "attributes", "Attributes"), link("c2", "health", "health", "Health"), event("seen", "seen", "self:Creature")]),
  entity("attributes", "Attributes", ["might", "intellect", "wisdom", "fortune", "hardiness", "agility", "sanity"].map((n) => field("a:" + n, n, "Attribute", { kind: "entity", id: "attribute" }))),
  entity("attribute", "Attribute", [int("t1", "baseValue"), int("t2", "maxValue"), event("t3", "changed", "self:Attribute, owner:Creature")]),
  entity("health", "Health", [int("h1", "current"), int("h2", "maximum"), int("h3", "temporary"), event("h4", "changed", "self:Health, owner:Creature")]),
].filter((c) => c.id !== without) });

test("Creature.equipment is a map of slot type to item, and an item goes only under its own slot type", async () => {
  const t = await setUp([]), gm = await t.token("email|gm", "loren@example.test");
  const call = (path: string, json?: unknown, method = json === undefined ? "GET" : "POST") => t.call(path, gm, method === "GET" ? {} : { method, json });
  const ok = async (path: string, json?: unknown, method?: string) => { const r = await call(path, json, method); assert.ok(r.status < 300, `${path}: ${JSON.stringify(r.body)}`); return r.body; };
  try {
    const me = (await ok("/me")).id;
    await ok(`/admin/users/${me}/roles/designer`, undefined, "PUT");
    let sys = await ok("/systems", { name: "From nothing" });
    const put = (diagram: unknown) => call(`/systems/${sys.id}/diagram`, { diagram, revision: sys.revision }, "PUT");
    const draw = async (diagram: unknown) => { const r = await put(diagram); assert.equal(r.status, 200, JSON.stringify(r.body)); return (sys = r.body); };
    const refused = async (diagram: unknown) => { const r = await put(diagram); assert.ok(r.status >= 400); return JSON.stringify(r.body); };
    const stored = async () => (await t.repos.systems.byId(me as never, sys.id))!.bundle as any;
    const cardIn = (s: any, id: string) => s.diagram.cards.find((c: any) => c.id === id);

    // Added to the model with everything else in place, and the same after opening it again.
    await draw(model({ map: null }));
    const others = sys.kinds.filter((k: any) => k.id !== "creature");
    await draw(model());
    sys = await ok(`/systems/${sys.id}`);
    assert.deepEqual(sys.kinds.filter((k: any) => k.id !== "creature"), others);
    const key = cardIn(sys, "slots").list;
    assert.deepEqual((await stored()).kinds.creature.fields.equipment, { type: `map<${key},item>`, name: "equipment", row: "map", match: "slotType" });
    assert.deepEqual(cardIn(sys, "creature").rows[0], equipment());

    // In play: what a creature an event carries has equipped.
    const play = async (equipment: unknown, e = "seen", as = "self") => (loadSystem(await stored(), {} as never).handle({ type: e, self: {}, owner: {}, [as]: { name: "Ben", equipment } } as never).rejected?.say ?? null);
    assert.equal(await play({ head: { slotType: "head" }, feet: { slotType: "feet" } }), null);
    assert.equal(await play({}), null, "no key is required");
    assert.equal(await play(undefined), null);
    assert.equal(await play({ head: null }), null, "an empty slot");
    assert.equal(await play({ tail: { slotType: "tail" } }), "Creature's equipment: tail isn't one of Equipment Slot Type's values.");
    assert.equal(await play({ head: 3 }), "Creature's equipment: what's under head isn't one Item.");
    assert.equal(await play({ head: { slotType: "feet" } }), "Creature's equipment: what's under head has slotType feet, so it doesn't go there.");
    assert.equal(await play({ head: {} }), "Creature's equipment: what's under head has slotType not set, so it doesn't go there.");
    assert.match((await play({ head: { slotType: "feet" } }, "h4", "owner"))!, /doesn't go there/, "whichever event carries the creature");

    // A condition looks one up by its key.
    const helmet = (from: object) => ({ name: "Bareheaded", examples: [], inputs: [{ id: "creature", name: "creature", type: "creature" }], graph: { nodes: [
      { id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "worn", kind: "read", path: ["equipment"], x: 200, y: 0, in: [{ from: "inputs", port: "creature" }] },
      { id: "slots", kind: "enum", list: key, x: 0, y: 200, in: [] }, { id: "head", kind: "select", pick: "head", x: 200, y: 200, in: [{ from: "slots" }] },
      { id: "at", kind: "lookup", x: 400, y: 0, in: [{ from: "worn" }, from] }, { id: "none", kind: "equals", op: "==", x: 600, y: 0, in: [{ from: "at" }, { value: null }] },
      { id: "result", kind: "result", x: 800, y: 0, in: [{ from: "none" }] }] } });
    const wrong = await call(`/systems/${sys.id}/conditions`, { revision: sys.revision, condition: helmet({ value: 3 }) });
    assert.ok(wrong.status >= 400 && /takes a Equipment Slot Type, not a number/.test(JSON.stringify(wrong.body)), JSON.stringify(wrong.body));
    sys = await ok(`/systems/${sys.id}/conditions`, { revision: sys.revision, condition: helmet({ from: "head" }) });
    const bare = loadSystem(await stored(), {} as never).formula(sys.conditions[0].id) as (c: unknown) => boolean;
    assert.deepEqual([bare({ equipment: {} }), bare({ equipment: { head: { slotType: "head" } } })], [true, false]);
    assert.match(await refused(model({ map: null })), /Creature's equipment is used by Bareheaded, so it can't be removed/);

    // New names follow; what the map uses can't go.
    await draw(model({ slots: "Body Slot", item: [slot("i1", "worn on")] }));
    assert.equal(cardIn(sys, "creature").rows[0].type, "Map of Body Slot to Item");
    assert.equal(await play({ head: { slotType: "feet" } }), "Creature's equipment: what's under head has worn on feet, so it doesn't go there.");
    assert.match(await refused(model({ item: [] })), /Creature's equipment matches its key to a field that's gone/);
    assert.match(await refused(model({ without: "item" })), /no longer on the canvas/);
    assert.match(await refused(model({ without: "slots" })), /no longer on the canvas/);

    // The match is theirs to clear, and a map can hold plain values.
    await draw(model({ map: equipment({}) }));
    assert.equal(await play({ head: { slotType: "feet" } }), null);
    sys = await ok(`/systems/${sys.id}/conditions/${sys.conditions[0].id}/remove`, { revision: sys.revision });
    await draw(model({ map: equipment({ value: { kind: "primitive", name: "Integer" } }) }));
    assert.deepEqual([cardIn(sys, "creature").rows[0].type, await play({ head: 2 }), await play({ head: "two" })],
      ["Map of Equipment Slot Type to Integer", null, "Creature's equipment: what's under head isn't a whole number."]);
  } finally { await t.app.close(); }
});
