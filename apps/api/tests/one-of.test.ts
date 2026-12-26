/** A field that's one of several entities, and telling which: each thing says what it is, so nothing is guessed. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSystem } from "@wanderlust/engine/system/interpreter";
import { setUp } from "./helpers.ts";

const at = { position: { x: 0, y: 0 } };
const field = (id: string, name: string, type: string, fieldType: object) => ({ id, group: "Fields", name, type, fieldType });
const int = (id: string, name: string) => field(id, name, "Integer", { kind: "primitive", name: "Integer" });
const link = (id: string, name: string, ref: string, type: string) => ({ id, group: "Relationships", name, ref, type });
const event = (id: string, name: string, type: string) => ({ id, group: "Publishes", name, type });
type Drawn = { id: string; [k: string]: unknown };
const entity = (id: string, name: string, rows: object[] = [], kindOf?: string): Drawn => ({ id, name, kind: "entity", ...at, rows, ...(kindOf ? { kindOf } : {}) });
const slot = (id: string, name = "slotType") => field(id, name, "Equipment Slot Type", { kind: "enum", id: "e-slots" });
const SLOTS = ["head", "neck", "shoulders", "arms", "chest", "hands", "waist", "finger", "legs", "feet", "back"];
const model = ({ of = ["e-creature", "e-item", "e-location"], creature = "Creature", without = "", discovery = true } = {}) => ({ version: 1, wires: [], cards: [
  { id: "e-slots", name: "Equipment Slot Type", kind: "enum", ...at, rows: SLOTS.map((name) => ({ id: "v:" + name, group: "Values", name, type: "" })) } as Drawn,
  entity("e-item", "Item", [slot("i1"), event("used", "used", "item:Item")]), entity("e-weapon", "Weapon", [int("w1", "damage")], "e-item"), entity("e-consumable", "Consumable", [int("u1", "uses")], "e-item"),
  entity("e-container", "Container", [int("k1", "capacity"), link("k2", "items", "e-item", "Item[]")]),
  entity("e-creature", creature, [field("map", "equipment", "Map of Equipment Slot Type to Item", { kind: "map", key: "e-slots", value: { kind: "entity", id: "e-item" }, match: "i1" }),
    link("c1", "attributes", "e-attributes", "Attributes"), link("c2", "health", "e-health", "Health")]),
  entity("e-attributes", "Attributes", ["might", "intellect", "wisdom", "fortune", "hardiness", "agility", "sanity"].map((n) => field("a:" + n, n, "Attribute", { kind: "entity", id: "e-attribute" }))),
  entity("e-attribute", "Attribute", [int("t1", "baseValue"), int("t2", "maxValue"), event("t3", "changed", `self:Attribute, owner:${creature}`)]),
  entity("e-health", "Health", [int("h1", "current"), int("h2", "maximum"), int("h3", "temporary"), event("h4", "changed", `self:Health, owner:${creature}`)]),
  entity("e-location", "Location", [int("l1", "danger")]),
  ...(discovery ? [entity("e-discovery", "Discovery", [field("d1", "source", "One of", { kind: "oneOf", of }), event("found", "found", "what:Discovery")])] : []),
].filter((c) => c.id !== without) });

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
    make: async (condition: unknown) => { const r = await s.condition(condition); assert.ok(r.status < 300, JSON.stringify(r.body)); s.sys = r.body; return s.sys.conditions.at(-1); },
    play: async () => loadSystem(await s.bundle(), {} as never),
    bundle: async () => (await t.repos.systems.byId(me as never, s.sys.id))!.bundle as any };
  return s;
}
const n = (id: string, kind: string, ins: object[], more: object = {}) => ({ id, kind, x: 0, y: 0, in: ins, ...more });
/** "Its source is a Creature, and that creature's current health is at most 0": the reading may come before the asking. */
const down = (pick: string | undefined = "e-creature", order = ["is", "low"]) => ({ name: "Found on the fallen", examples: [], inputs: [{ id: "found", name: "found", type: "e-discovery" }], graph: { nodes: [
  n("inputs", "inputs", []), n("source", "read", [{ from: "inputs", port: "found" }], { path: ["source"] }), n("isa", "isa", [{ from: "source" }], { pick }),
  n("health", "read", [{ from: "isa" }], { path: ["health"] }), n("current", "read", [{ from: "health" }], { path: ["current"] }), n("low", "compare", [{ from: "current" }, { value: 0 }], { op: "<=" }),
  n("both", "all", order.map((x) => (x === "is" ? { from: "isa", port: "is" } : { from: "low" }))), n("result", "result", [{ from: "both" }])] } });
const heavy = (type = "e-item", pick = "e-weapon") => ({ name: "Hits hard", examples: [], inputs: [{ id: "item", name: "item", type }], graph: { nodes: [
  n("inputs", "inputs", []), n("isa", "isa", [{ from: "inputs", port: "item" }], { pick }), n("damage", "read", [{ from: "isa" }], { path: ["damage"] }),
  n("more", "compare", [{ from: "damage" }, { value: 5 }], { op: ">" }), n("both", "all", [{ from: "isa", port: "is" }, { from: "more" }]), n("result", "result", [{ from: "both" }])] } });

test("Discovery.source is one of Creature, Item, Location: stored, shown in words, and refused when it's anything else", async () => {
  const s = await start();
  try {
    await s.draw(model());
    s.sys = await s.ok(`/systems/${s.sys.id}`);
    assert.deepEqual((await s.bundle()).kinds["e-discovery"].fields.source, { type: "oneOf<e-creature,e-item,e-location>", name: "source", row: "d1" });
    const row = () => s.sys.diagram.cards.find((c: any) => c.id === "e-discovery").rows[0];
    assert.deepEqual([row().type, row().fieldType.of], ["One of Creature, Item, Location", ["e-creature", "e-item", "e-location"]]);

    const say = async (source: unknown) => (await s.play()).handle({ type: "found", what: { source } } as never).rejected?.say ?? null;
    assert.deepEqual([await say({ $is: "e-creature" }), await say({ $is: "e-location" }), await say({ $is: "e-weapon" }), await say(null)], [null, null, null, null], "a Weapon is an Item");
    assert.equal(await say({ $is: "e-health" }), "Discovery's source is a Health, not one of Creature, Item, Location.");
    assert.equal(await say({ health: { current: 3 } }), "Discovery's source has to say which it is: one of Creature, Item, Location.", "never guessed from what it holds");
    // The same mark keeps a map, and what an event carries, to what they're for.
    const equipped = (await s.play()).handle({ type: "h4", self: {}, owner: { equipment: { head: { $is: "e-location", slotType: "head" } } } } as never);
    assert.equal(equipped.rejected!.say, "Creature's equipment: what's under head isn't one Item.");
    assert.equal((await s.play()).handle({ type: "used", item: { $is: "e-creature" } } as never).rejected!.say, "“used” carries an Item as item, not a Creature.");

    await s.draw(model({ creature: "Being" }));
    assert.equal(row().type, "One of Being, Item, Location");
    assert.match(await s.refused(model({ of: ["e-item"] })), /Discovery's source is one of several entities: choose at least two/);
    assert.match(await s.refused(model({ without: "e-location" })), /no longer on the canvas/);
  } finally { await s.t.app.close(); }
});

test("a condition asks which it is, and reads that entity's own fields", async () => {
  const s = await start();
  try {
    await s.draw(model());
    const made = await s.make(down()), hard = await s.make(heavy());
    assert.deepEqual(made.rows.map((r: any) => r.text), ["All of these", "found's source is a Creature", "found's source as a Creature's health current is at most 0"]);
    // It opens again as it was drawn.
    assert.deepEqual(made.graph.nodes.filter((x: any) => x.kind === "isa").map((x: any) => x.pick), ["e-creature"]);
    const { nodes } = made.graph, both = nodes.find((x: any) => x.kind === "all");
    assert.equal(both.in[0].port, "is");
    s.sys = await s.ok(`/systems/${s.sys.id}/conditions/${made.id}`, { revision: s.sys.revision, condition: { name: made.name, inputs: made.inputs.map(({ canvas: _, ...i }: any) => i), examples: [], graph: made.graph } }, "PUT");

    const run = async (id: string, x: unknown) => ((await s.play()).formula(id) as any)(x);
    const creature = (current: number) => ({ source: { $is: "e-creature", health: { current } } });
    assert.deepEqual([await run(made.id, creature(0)), await run(made.id, creature(4)), await run(made.id, { source: { $is: "e-location", danger: 0 } }), await run(made.id, {})], [true, false, false, false]);
    assert.deepEqual([await run(hard.id, { $is: "e-weapon", damage: 8 }), await run(hard.id, { $is: "e-weapon", damage: 2 }), await run(hard.id, { $is: "e-consumable", uses: 9 }), await run(hard.id, { damage: 8 })], [true, false, false, false], "a thing that doesn't say isn't");

    // Read first, asked second: what isn't a Creature has no health, and nothing breaks.
    const back = await s.make({ ...down("e-creature", ["low", "is"]), name: "The other way round" });
    assert.deepEqual([await run(back.id, creature(0)), await run(back.id, { source: { $is: "e-location" } })], [true, false]);

    // An example says whether it is one, then what it holds.
    const tried = async (facts: object) => (await s.ok(`/systems/${s.sys.id}/conditions/try`, { condition: { ...down(), name: "Tried" }, facts, expect: true }));
    const first = await tried({});
    assert.deepEqual([first.need.words, first.need.answer], ["found's source is a Creature", "yesno"]);
    assert.equal((await tried({ [first.need.key]: false })).got, false);
    const then = await tried({ [first.need.key]: true });
    assert.equal((await tried({ [first.need.key]: true, [then.need.key]: 0 })).got, true);

    // Asked of something it can never be, or not asked anything.
    const no = async (c: unknown) => { const r = await s.condition(c); assert.ok(r.status >= 400, "it was saved"); return r.body.message ?? JSON.stringify(r.body); };
    assert.match(await no({ ...down("e-health"), name: "Never" }), /is never a Health/);
    assert.match(await no({ ...down(""), name: "Nothing chosen" }), /choose which entity/);
    assert.match(await no({ ...heavy("e-location"), name: "Only a place" }), /one of several entities, or an entity that has kinds/);
    // What's asked for, or read of it, has to stay.
    assert.match(await s.refused(model({ without: "e-weapon" })), /Weapon is used by Hits hard, so it can't be removed/);
    const bare = model(); (bare.cards.find((c) => c.id === "e-weapon") as any).rows = [];
    assert.match(await s.refused(bare), /Weapon's damage is used by Hits hard, so it can't be removed/);
  } finally { await s.t.app.close(); }
});
