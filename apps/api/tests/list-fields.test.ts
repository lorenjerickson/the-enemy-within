/** A list of something, as an entity's field or as what an event carries: stored, checked entry by entry, and read by conditions and rules. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSystem } from "@wanderlust/engine/system/interpreter";
import { setUp } from "./helpers.ts";

const at = { position: { x: 0, y: 0 } };
type Row = { id: string; [k: string]: unknown };
type Drawn = { id: string; name: string; kind: string; rows: Row[]; [k: string]: unknown };
const field = (id: string, name: string, type: string, fieldType: object): Row => ({ id, group: "Fields", name, type, fieldType });
const plain = (name: string) => ({ kind: "primitive", name }), thing = (id: string) => ({ kind: "entity", id });
const int = (id: string, name: string) => field(id, name, "Integer", plain("Integer"));
const list = (id: string, name: string, of: object) => field(id, name, "List of …", { kind: "list", of });
const entity = (id: string, name: string, rows: Row[] = [], more: object = {}): Drawn => ({ id, name, kind: "entity", ...at, rows, ...more });
const event = (id: string, name: string, type: string): Row => ({ id, group: "Publishes", name, type });
const metals: Drawn = { id: "e-metals", name: "Metal", kind: "enum", ...at, rows: ["iron", "brass"].map((v) => ({ id: "v:" + v, group: "Values", name: v, type: "" })) };
const diagram = (cards: Drawn[], wires: object[] = []) => ({ version: 1, cards, wires });
const n = (id: string, kind: string, ins: object[], more: object = {}) => ({ id, kind, x: 0, y: 0, in: ins, ...more });
const ring = (key = "Key", rows: Row[] = [], of = ["e-key", "e-door"]) => [entity("e-ring", "Ring", [list("g1", "keys", thing("e-key")), list("g2", "marks", plain("Text")), list("g3", "metals", { kind: "enum", id: "e-metals" }),
  list("g4", "opens", { kind: "oneOf", of }), list("g5", "tests", { kind: "condition" }), { id: "g6", group: "Relationships", name: "spares", ref: "e-key", type: key + "[]" }, ...rows]),
  entity("e-key", key, [int("y1", "teeth")]), entity("e-master", "Master", [], { kindOf: "e-key" }), entity("e-door", "Door"), metals];

async function start() {
  const t = await setUp([]), gm = await t.token("email|gm", "loren@example.test");
  const call = (path: string, json?: unknown, method = json === undefined ? "GET" : "POST") => t.call(path, gm, method === "GET" ? {} : { method, json });
  const ok = async (path: string, json?: unknown, method?: string) => { const r = await call(path, json, method); assert.ok(r.status < 300, `${path}: ${JSON.stringify(r.body)}`); return r.body; };
  const me = (await ok("/me")).id;
  await ok(`/admin/users/${me}/roles/designer`, undefined, "PUT");
  const s = { t, ok, sys: await ok("/systems", { name: "From nothing" }),
    put: (d: unknown) => call(`/systems/${s.sys.id}/diagram`, { diagram: d, revision: s.sys.revision }, "PUT"),
    draw: async (d: unknown) => { const r = await s.put(d); assert.equal(r.status, 200, JSON.stringify(r.body)); return (s.sys = r.body); },
    refused: async (d: unknown) => { const r = await s.put(d); assert.ok(r.status >= 400, "it was saved"); return JSON.stringify(r.body); },
    make: async (name: string, inputs: object[], nodes: object[]) => { const r = await call(`/systems/${s.sys.id}/conditions`, { revision: s.sys.revision, condition: { name, examples: [], inputs, graph: { nodes: [n("inputs", "inputs", []), ...nodes] } } });
      assert.ok(r.status < 300, JSON.stringify(r.body)); s.sys = r.body; return s.sys.conditions.at(-1); },
    row: (id: string) => s.sys.diagram.cards.flatMap((c: Drawn) => c.rows).find((r: Row) => r.id === id) as Row,
    bundle: async () => (await t.repos.systems.byId(me as never, s.sys.id))!.bundle as any,
    play: async () => loadSystem(await s.bundle(), {} as never) };
  return s;
}

test("an entity's lists are stored, read in words, follow names, and each entry has to fit", async () => {
  const s = await start();
  try {
    await s.draw(diagram(ring("Key", [event("found", "found", "ring:Ring")])));
    s.sys = await s.ok(`/systems/${s.sys.id}`);
    assert.deepEqual(["g1", "g2", "g3", "g4", "g5"].map((r) => s.row(r).type), ["List of Key", "List of Text", "List of Metal", "List of One of Key, Door", "List of Condition"]);
    assert.deepEqual(Object.values((await s.bundle()).kinds["e-ring"].fields).map((f: any) => f.type), ["e-key[]", "text[]", "metal[]", "oneOf<e-key,e-door>[]", "condition[]", "e-key"]);

    const say = async (ring: object) => (await s.play()).handle({ type: "found", ring } as never).rejected?.say ?? null;
    assert.deepEqual([await say({}), await say({ keys: [], marks: null }), await say({ keys: [{ teeth: 3 }, { $is: "e-master" }], marks: ["a"], metals: ["iron"], opens: [{ $is: "e-door" }] })], [null, null, null]);
    assert.equal(await say({ keys: { teeth: 3 } }), "Ring's keys has to be a list.");
    assert.equal(await say({ keys: [{ teeth: 3 }, { $is: "e-door" }] }), "Ring's keys: entry 2 isn't one Key.");
    assert.equal(await say({ marks: ["a", 3] }), "Ring's marks: entry 2 isn't text.");
    assert.equal(await say({ metals: ["gold"] }), "Ring's metals: entry 1 isn't one of Metal's values.");
    assert.equal(await say({ opens: [{ $is: "e-ring" }] }), "Ring's opens: entry 1 is a Ring, not one of Key, Door.");

    await s.draw(diagram(ring("Passkey", [event("found", "found", "ring:Ring")])));
    assert.deepEqual([s.row("g1").type, s.row("g4").type], ["List of Passkey", "List of One of Passkey, Door"]);
    assert.match(await s.refused(diagram(ring().filter((c) => c.id !== "e-metals"))), /Ring's metals has a type that's no longer on the canvas/);
    assert.match(await s.refused(diagram(ring("Key", [], ["e-key"]))), /Ring's opens is one of several entities: choose at least two/);
  } finally { await s.t.app.close(); }
});

test("a condition counts and searches a list, the entity's own Many relationship too, and one that isn't there is empty", async () => {
  const s = await start();
  try {
    await s.draw(diagram(ring()));
    const from = [{ id: "ring", name: "ring", type: "e-ring" }], end = (id: string) => n("result", "result", [{ from: id }]);
    const read = (path: string) => n("list", "read", [{ from: "inputs", port: "ring" }], { path: [path] });
    const run = async (id: string, x: unknown) => ((await s.play()).formula(id) as any)(x);
    for (const path of ["keys", "spares"]) {
      const many = await s.make(`Has ${path}`, from, [read(path), n("count", "count", [{ from: "list" }]), n("more", "compare", [{ from: "count" }, { value: 1 }], { op: ">" }), end("more")]);
      assert.deepEqual([await run(many.id, { [path]: [{}, {}] }), await run(many.id, { [path]: [{}] }), await run(many.id, {})], [true, false, false]);
      const big = await s.make(`Big ${path}`, from, [read(path), n("each", "each", [{ from: "list" }]), n("teeth", "read", [{ from: "each" }], { path: ["teeth"] }), n("more", "compare", [{ from: "teeth" }, { value: 5 }], { op: ">" }), n("some", "some", [{ from: "each" }, { from: "more" }]), end("some")]);
      assert.deepEqual([await run(big.id, { [path]: [{ teeth: 2 }, { teeth: 9 }] }), await run(big.id, { [path]: [{ teeth: 2 }] }), await run(big.id, {})], [true, false, false]);
    }
    // The same list goes to a condition that takes one, and an enum's is searched by its values.
    const several = await s.make("Several", [{ id: "keys", name: "keys", type: "e-key[]" }], [n("count", "count", [{ from: "inputs", port: "keys" }]), n("more", "compare", [{ from: "count" }, { value: 1 }], { op: ">" }), end("more")]);
    const uses = await s.make("Ring of several", from, [read("keys"), n("call", "call", [{ from: "list" }], { fn: several.id }), end("call")]);
    assert.equal(await run(uses.id, { keys: [{}, {}] }), true);
    const brass = await s.make("Any brass", from, [read("metals"), n("each", "each", [{ from: "list" }]), n("is", "equals", [{ from: "each" }, { value: "brass" }]), n("some", "some", [{ from: "each" }, { from: "is" }]), end("some")]);
    assert.deepEqual([await run(brass.id, { metals: ["iron", "brass"] }), await run(brass.id, { metals: ["iron"] })], [true, false]);
    assert.deepEqual(["text[]", "metal[]", "e-key[]"].map((id) => s.sys.vocabulary.types.find((t: any) => t.id === id)?.label), ["List of Text", "List of Metal", "List of Key"]);
    // Tried on an example, it asks how many, then for each.
    const tried = (facts: object) => s.ok(`/systems/${s.sys.id}/conditions/try`, { condition: { name: "Tried", examples: [], inputs: from, graph: brass.graph }, facts, expect: true });
    const first = await tried({});
    assert.equal(first.need.answer, "count");
    const second = await tried({ [first.need.key]: 1 });
    assert.equal((await tried({ [first.need.key]: 1, [second.need.key]: "brass" })).got, true);
  } finally { await s.t.app.close(); }
});

test("an event carries a list, a rule passes it to a condition and on to the event it publishes, and each entry has to fit", async () => {
  const s = await start();
  try {
    const bell = entity("e-bell", "Bell", [event("rung", "rung", "bell:Bell, heard:Key[], times:Integer[]"), event("still", "still", "bell:Bell, heard:Key[]")]);
    await s.draw(diagram([...ring(), bell]));
    assert.deepEqual((await s.bundle()).events.rung.fields, { heard: "list<e-key>", times: "list<int>" });
    const many = await s.make("Heard by several", [{ id: "who", name: "who", type: "e-key[]" }], [n("count", "count", [{ from: "inputs", port: "who" }]), n("more", "compare", [{ from: "count" }, { value: 1 }], { op: ">" }), n("result", "result", [{ from: "more" }])]);
    const port = (group: string) => (id: string, name: string, type: string): Row => ({ id, group, name, type }), out = port("Outputs"), inp = port("Inputs");
    const wire = (source: string, sourceHandle: string, target: string, targetHandle: string) => ({ id: sourceHandle + targetHandle, source, sourceHandle, target, targetHandle });
    await s.draw(diagram([...ring(), { ...bell, rows: [...bell.rows, { id: "h1", group: "Handles", name: "Settle", type: "", event: "rung", ref: "e-bell" }] },
      { id: "r1", name: "Settle", kind: "step", operation: "Handler", rule: "h1", ...at, rows: [inp("r-e", "event", "Event"), out("r-p", "publisher", "Bell"), out("r-s", "self", "Bell"), out("r-b", "bell", "Bell"), out("r-h", "heard", "Key[]"), out("r-n", "times", "Integer[]"), out("r-t", "triggered", "Signal")] },
      { id: "u1", name: "Heard by several", kind: "step", operation: "Condition", condition: many.id, ...at, rows: [inp("u-w", "who", "Key[]"), out("u-r", "result", "Boolean")] },
      { id: "p1", name: "still", kind: "step", operation: "Publish event", publish: { entity: "e-bell", event: "still" }, ...at, rows: [inp("p-w", "when", "Signal"), inp("p-i", "if", "Boolean"), inp("p-b", "bell", "Bell"), inp("p-h", "heard", "Key[]"), out("p-o", "published", "Signal")] }],
    [wire("r1", "r-t", "p1", "p-w"), wire("r1", "r-b", "p1", "p-b"), wire("r1", "r-h", "p1", "p-h"), wire("r1", "r-h", "u1", "u-w"), wire("u1", "u-r", "p1", "p-i")]));
    assert.equal(s.sys.drawn[0].problem, null);
    const ringing = async (more: object) => (await s.play()).handle({ type: "rung", bell: {}, heard: [], times: [], ...more } as never) as any;
    const two = await ringing({ heard: [{ teeth: 1 }, { teeth: 2 }] });
    assert.deepEqual(two.events.filter((e: any) => e.type === "still").map((e: any) => e.heard), [[{ teeth: 1 }, { teeth: 2 }]]);
    assert.equal((await ringing({ heard: [{ teeth: 1 }] })).events.filter((e: any) => e.type === "still").length, 0);
    assert.equal((await ringing({ heard: [{}, { $is: "e-door" }] })).rejected.say, "“rung”: heard: entry 2 isn't one Key.");
    assert.equal((await ringing({ times: [1, "two"] })).rejected.say, "“rung”: times: entry 2 isn't a whole number.");
  } finally { await s.t.app.close(); }
});
