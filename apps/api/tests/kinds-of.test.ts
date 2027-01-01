/** An entity that's a kind of another: it has everything that one has and goes wherever that one is taken, never the other way round. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSystem } from "@wanderlust/engine/system/interpreter";
import { setUp } from "./helpers.ts";

const at = { position: { x: 0, y: 0 } };
const field = (id: string, name: string, type: string, fieldType: object) => ({ id, group: "Fields", name, type, fieldType });
const int = (id: string, name: string) => field(id, name, "Number", { kind: "primitive", name: "Number" });
const slot = (id: string, name = "slotType") => field(id, name, "Equipment Slot Type", { kind: "enum", id: "e-slots" });
const link = (id: string, name: string, ref: string, type: string) => ({ id, group: "Relationships", name, ref, type });
const event = (id: string, name: string, type: string) => ({ id, group: "Publishes", name, type });
const entity = (id: string, name: string, rows: object[] = [], kindOf?: string) => ({ id, name, kind: "entity", ...at, rows, ...(kindOf ? { kindOf } : {}) });
const SLOTS = ["head", "neck", "shoulders", "arms", "chest", "hands", "waist", "finger", "legs", "feet", "back"];
const used = event("used", "used", "item:Item"), broke = event("broke", "broke", "item:Item");
const weapon = (rows: object[] = [int("w1", "damage")], kindOf: string | undefined = "e-item") => entity("e-weapon", "Weapon", rows, kindOf);
const consumable = entity("e-consumable", "Consumable", [int("u1", "uses")], "e-item");
type Parts = { kinds?: object[]; item?: object[]; itemName?: string; itemKind?: string; without?: string; more?: object[]; holds?: string; match?: string; wires?: string[][] };
const model = ({ kinds = [weapon(), consumable], item = [slot("i1"), used, broke], itemName = "Item", itemKind, without = "", more = [], holds = "e-item", match = "i1", wires = [] }: Parts = {}) => ({ version: 1,
  wires: wires.map(([source, sourceHandle, target, targetHandle], i) => ({ id: "w" + i, source, sourceHandle, target, targetHandle })), cards: [
  { id: "e-slots", name: "Equipment Slot Type", kind: "enum", ...at, rows: SLOTS.map((name) => ({ id: "v:" + name, group: "Values", name, type: "" })) },
  entity("e-item", itemName, item, itemKind), ...kinds, entity("e-container", "Container", [int("k1", "capacity"), link("k2", "items", "e-item", "Item[]")]),
  entity("e-creature", "Creature", [field("map", "equipment", "Map of Equipment Slot Type to Item", { kind: "map", key: "e-slots", value: { kind: "entity", id: holds }, match }),
    link("c1", "attributes", "e-attributes", "Attributes"), link("c2", "health", "e-health", "Health"), event("equipped", "equipped", "self:Creature")]),
  entity("e-attributes", "Attributes", ["might", "intellect", "wisdom", "fortune", "hardiness", "agility", "sanity"].map((n) => field("a:" + n, n, "Attribute", { kind: "entity", id: "e-attribute" }))),
  entity("e-attribute", "Attribute", [int("t1", "baseValue"), int("t2", "maxValue"), event("t3", "changed", "self:Attribute, owner:Creature")]),
  entity("e-health", "Health", [int("h1", "current"), int("h2", "maximum"), int("h3", "temporary"), event("h4", "changed", "self:Health, owner:Creature")]), ...more,
].filter((c) => (c as { id: string }).id !== without) });

async function start() {
  const t = await setUp([]), gm = await t.token("email|gm", "loren@example.test");
  const call = (path: string, json?: unknown, method = json === undefined ? "GET" : "POST") => t.call(path, gm, method === "GET" ? {} : { method, json });
  const ok = async (path: string, json?: unknown, method?: string) => { const r = await call(path, json, method); assert.ok(r.status < 300, `${path}: ${JSON.stringify(r.body)}`); return r.body; };
  const me = (await ok("/me")).id;
  await ok(`/admin/users/${me}/roles/designer`, undefined, "PUT");
  const s = { t, ok, sys: await ok("/systems", { name: "From nothing" }),
    put: (diagram: unknown) => call(`/systems/${s.sys.id}/diagram`, { diagram, revision: s.sys.revision }, "PUT"),
    draw: async (diagram: unknown) => { const r = await s.put(diagram); assert.equal(r.status, 200, JSON.stringify(r.body)); return (s.sys = r.body); },
    refused: async (diagram: unknown) => { const r = await s.put(diagram); assert.ok(r.status >= 400, "it was saved"); return JSON.stringify(r.body); },
    condition: (condition: unknown) => call(`/systems/${s.sys.id}/conditions`, { revision: s.sys.revision, condition }),
    bundle: async () => (await t.repos.systems.byId(me as never, s.sys.id))!.bundle as any };
  return s;
}
/** A condition that takes one thing and compares one of its numbers or words. */
const reads = (name: string, input: string, path: string, value: unknown) => ({ name, examples: [], inputs: [{ id: "it", name: "it", type: input }], graph: { nodes: [
  { id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "read", kind: "read", path: [path], x: 200, y: 0, in: [{ from: "inputs", port: "it" }] },
  { id: "same", kind: "equals", op: "==", x: 400, y: 0, in: [{ from: "read" }, { value }] }, { id: "result", kind: "result", x: 600, y: 0, in: [{ from: "same" }] }] } });
/** One that takes a thing and hands it to another condition. */
const asks = (name: string, input: string, fn: string) => ({ name, examples: [], inputs: [{ id: "it", name: "it", type: input }], graph: { nodes: [
  { id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "ask", kind: "call", fn, x: 200, y: 0, in: [{ from: "inputs", port: "it" }] }, { id: "result", kind: "result", x: 400, y: 0, in: [{ from: "ask" }] }] } });

test("a Weapon and a Consumable are kinds of Item: stored, with Item's fields, and kept to one line", async () => {
  const s = await start();
  try {
    await s.draw(model());
    s.sys = await s.ok(`/systems/${s.sys.id}`);
    const b = await s.bundle();
    assert.deepEqual([b.kinds["e-weapon"].kindOf, Object.keys(b.kinds["e-weapon"].fields), b.kinds["e-consumable"].kindOf, b.kinds["e-item"].kindOf], ["e-item", ["damage"], "e-item", undefined]);
    assert.equal(s.sys.diagram.cards.find((c: any) => c.id === "e-weapon").kindOf, "e-item");
    assert.deepEqual(["e-weapon", "e-consumable", "e-item"].map((k) => s.sys.vocabulary.paths[k].map((p: any) => p.label)), [["slot type", "name", "description", "discoveries", "damage"], ["slot type", "name", "description", "discoveries", "uses"], ["slot type", "name", "description", "discoveries"]]);

    // A kind of a kind has it all, and nothing goes round in a circle or says a name twice.
    const sword = entity("e-sword", "Sword", [int("x1", "length")], "e-weapon");
    await s.draw(model({ kinds: [weapon(), consumable, sword] }));
    assert.deepEqual(s.sys.vocabulary.paths["e-sword"].map((p: any) => p.label), ["slot type", "name", "description", "discoveries", "damage", "length"]);
    assert.match(await s.refused(model({ kinds: [weapon(), consumable, sword], itemKind: "e-sword" })), /can't be a kind of itself/);
    assert.match(await s.refused(model({ itemKind: "e-item" })), /Item can't be a kind of itself/);
    assert.match(await s.refused(model({ kinds: [weapon([int("w1", "Slottype")]), consumable] })), /Weapon already has slotType, from Item/);
    assert.match(await s.refused(model({ without: "e-item" })), /no longer on the canvas/);
  } finally { await s.t.app.close(); }
});

test("equipment takes any kind of Item by the slot type it gets from Item", async () => {
  const s = await start();
  try {
    const say = async (equipment: unknown) => loadSystem(await s.bundle(), {} as never).handle({ type: "equipped", self: { equipment } } as never).rejected?.say ?? null;
    for (const holds of ["e-item", "e-weapon"]) {
      await s.draw(model({ holds }));
      assert.equal(await say({ hands: { slotType: "hands", damage: 6 } }), null);
      assert.equal(await say({ head: { slotType: "hands", damage: 6 } }), "Creature's equipment: what's under head has slotType hands, so it doesn't go there.");
    }
    // A map a kind gets from its parent is checked too.
    const rider = entity("e-rider", "Rider", [event("rode", "rode", "self:Rider")], "e-creature");
    await s.draw(model({ more: [rider] }));
    const rode = loadSystem(await s.bundle(), {} as never).handle({ type: "rode", self: { equipment: { tail: {} } } } as never);
    assert.match(rode.rejected!.say, /tail isn't one of Equipment Slot Type's values/);
  } finally { await s.t.app.close(); }
});

test("a condition that takes an Item takes a Weapon, not the other way round, and what's read through a kind has to stay", async () => {
  const s = await start();
  try {
    await s.draw(model());
    const made = async (c: unknown) => { const r = await s.condition(c); assert.ok(r.status < 300, JSON.stringify(r.body)); s.sys = r.body; return s.sys.conditions.at(-1).id as string; };
    const worn = await made(reads("Worn on head", "e-item", "slotType", "head")), strong = await made(reads("Hits hard", "e-weapon", "damage", 6));
    const both = await made(asks("Weapon on head", "e-weapon", worn));
    const back = await s.condition(asks("Any item hits hard", "e-item", strong));
    assert.ok(back.status >= 400 && /takes a Weapon, not a Item/.test(JSON.stringify(back.body)), JSON.stringify(back.body));
    assert.equal((loadSystem(await s.bundle(), {} as never).formula(both) as any)({ slotType: "head", damage: 6 }), true);

    await made(reads("Weapon for hands", "e-weapon", "slotType", "hands"));
    assert.match(await s.refused(model({ kinds: [weapon(undefined, ""), consumable] })), /Weapon has to stay a kind of Item: Weapon for hands reads its slotType/);
    const other = [slot("i9", "worn"), used, broke];
    const gone = await s.refused(model({ item: other, match: "i9" }));
    assert.match(gone, /Item's slotType is used by Worn on head, so it can't be removed/);
    assert.match(gone, /Item's slotType is used by Weapon for hands through Weapon, so it can't be removed/);

    // New names follow.
    await s.draw(model({ itemName: "Thing", item: [slot("i1", "goes on"), event("used", "used", "item:Thing"), event("broke", "broke", "item:Thing")] }));
    assert.deepEqual(s.sys.vocabulary.paths["e-weapon"].map((p: any) => p.label), ["goes on", "damage"]);
    assert.equal((loadSystem(await s.bundle(), {} as never).formula(both) as any)({ slotType: "head" }), true);
  } finally { await s.t.app.close(); }
});

test("a rule hears its parent's event from a kind, and a kind can be what a rule passes on", async () => {
  const s = await start();
  try {
    const port = (id: string, group: string, name: string, type: string) => ({ id, group, name, type });
    const swung = event("swung", "swung", "weapon:Weapon"), hears = (row: string) => ({ id: "h1", group: "Handles", name: "Wear", type: "", ref: row === "swung" ? "e-weapon" : "e-item", event: row });
    const steps = (type: string, out: string, takes: string, row: string) => [{ id: "when", name: "Wear", kind: "step", operation: "Handler", rule: "h1", ...at, rows: [port("event", "Inputs", "event", "Event"), port("publisher", "Outputs", "publisher", type), port("self", "Outputs", "self", "Item"), port("got", "Outputs", out, type), port("go", "Outputs", "triggered", "Signal")] },
      { id: "then", name: row, kind: "step", operation: "Publish event", publish: { entity: row === "swung" ? "e-weapon" : "e-item", event: row }, ...at, rows: [port("in", "Inputs", "when", "Signal"), port("if", "Inputs", "if", "Boolean"), port("give", "Inputs", takes, type === "Weapon" ? "Item" : "Weapon"), port("done", "Outputs", "published", "Signal")] }];
    const wires = [[ "when", "go", "then", "in"], ["when", "got", "then", "give"]];
    // Swinging a Weapon breaks an Item: a Weapon goes where an Item is taken.
    await s.draw(model({ item: [slot("i1"), used, broke, hears("swung")], kinds: [weapon([int("w1", "damage"), swung]), consumable], more: steps("Weapon", "weapon", "item", "broke"), wires }));
    assert.equal(s.sys.drawn[0].problem, null, JSON.stringify(s.sys.drawn));
    const ran = loadSystem(await s.bundle(), {} as never).handle({ type: "swung", weapon: { slotType: "hands", damage: 6 } } as never);
    assert.deepEqual(ran.events.map((e: any) => [e.type, (e.item ?? e.weapon).damage]), [["swung", 6], ["broke", 6]]);
    // The other way round it stays a draft, and says why.
    await s.draw(model({ item: [slot("i1"), used, broke, hears("used")], kinds: [weapon([int("w1", "damage"), swung]), consumable], more: steps("Item", "item", "weapon", "swung"), wires }));
    assert.match(JSON.stringify(s.sys.drawn[0].problem), /weapon takes Weapon, not Item/);
    // Item's own event, about a Weapon.
    await s.draw(model({ item: [slot("i1"), used, broke, hears("used")], more: steps("Item", "item", "item", "broke").map((c: any) => ({ ...c, rows: c.rows.map((r: any) => (r.id === "give" ? { ...r, type: "Item" } : r)) })), wires }));
    assert.deepEqual(loadSystem(await s.bundle(), {} as never).handle({ type: "used", item: { slotType: "hands", damage: 6 } } as never).events.map((e: any) => e.type), ["used", "broke"]);
  } finally { await s.t.app.close(); }
});
