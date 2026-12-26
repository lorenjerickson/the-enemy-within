/** An entity's field can be a condition: the domain canvas says what every such condition is given, whatever the entity. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { setUp } from "./helpers.ts";

const at = { position: { x: 0, y: 0 } };
type Row = { id: string; [k: string]: unknown };
type Drawn = { id: string; name: string; kind: string; rows: Row[]; [k: string]: unknown };
const field = (id: string, name: string, type: string, fieldType: object): Row => ({ id, group: "Fields", name, type, fieldType });
const int = (id: string, name: string) => field(id, name, "Integer", { kind: "primitive", name: "Integer" });
const entity = (id: string, name: string, rows: Row[] = []): Drawn => ({ id, name, kind: "entity", ...at, rows });
const asks = (id: string, name: string, node: string) => field(id, name, "", { kind: "condition", id: node });
const given = (node: string, input: string, name: string, type: string, fieldType: object): Row => ({ id: `${node}:${input}`, group: "Inputs", name, type, fieldType });
const node = (id: string, name: string, rows: Row[] = []): Drawn => ({ id, name, kind: "condition", ...at, rows });
const diagram = (cards: Drawn[], wires: object[] = []) => ({ version: 1, cards, wires });
const n = (id: string, kind: string, ins: object[], more: object = {}) => ({ id, kind, x: 0, y: 0, in: ins, ...more });

async function start() {
  const t = await setUp([]), gm = await t.token("email|gm", "loren@example.test");
  const call = (path: string, json?: unknown, method = json === undefined ? "GET" : "POST") => t.call(path, gm, method === "GET" ? {} : { method, json });
  const ok = async (path: string, json?: unknown, method?: string) => { const r = await call(path, json, method); assert.ok(r.status < 300, `${path}: ${JSON.stringify(r.body)}`); return r.body; };
  const me = (await ok("/me")).id;
  await ok(`/admin/users/${me}/roles/designer`, undefined, "PUT");
  const s = { t, sys: await ok("/systems", { name: "From nothing" }),
    put: (d: unknown) => call(`/systems/${s.sys.id}/diagram`, { diagram: d, revision: s.sys.revision }, "PUT"),
    draw: async (d: unknown) => { const r = await s.put(d); assert.equal(r.status, 200, JSON.stringify(r.body)); return (s.sys = r.body); },
    refused: async (d: unknown) => { const r = await s.put(d); assert.ok(r.status >= 400, "it was saved"); return JSON.stringify(r.body); },
    save: async (condition: unknown, id = "") => { const r = await call(`/systems/${s.sys.id}/conditions${id && "/" + id}`, { revision: s.sys.revision, condition }, id ? "PUT" : "POST"); if (r.status < 300) s.sys = r.body; return r; },
    remove: (id: string) => call(`/systems/${s.sys.id}/conditions/${id}/remove`, { revision: s.sys.revision }),
    reload: async () => (s.sys = await ok(`/systems/${s.sys.id}`)),
    card: (id: string) => s.sys.diagram.cards.find((c: Drawn) => c.id === id) as Drawn,
    bundle: async () => (await t.repos.systems.byId(me as never, s.sys.id))!.bundle as any };
  return s;
}
const creature = entity("e-creature", "Creature", [int("c1", "health")]);
const party = given("k1", "input", "party", "Creature[]", { kind: "entity", id: "e-creature" });
const objective = entity("e-objective", "Objective", [asks("o1", "success", "k1"), asks("o2", "failure", "k1")]);

test("an Objective's success and failure are conditions given the party: saved with nothing drawn inside, once, and read back", async () => {
  const s = await start();
  try {
    await s.draw(diagram([creature, objective, node("k1", "Objective met", [party])]));
    const b = await s.bundle(), made = s.card("k1").condition as string;
    assert.deepEqual(b.kinds["e-objective"].fields.success, { type: `condition<${made}>`, name: "success", row: "o1" });
    assert.equal(b.kinds["e-objective"].fields.failure.type, `condition<${made}>`);
    assert.deepEqual(b.formulas[`${made}(input)`].condition, { name: "Objective met", inputs: [{ name: "party", type: "e-creature[]" }], empty: true });
    await s.reload();
    assert.deepEqual(s.card("k1").rows, [party]);
    const listed = s.sys.conditions.find((c: { id: string }) => c.id === made);
    assert.deepEqual([listed.empty, listed.fields, listed.usedBy, listed.inputs[0].canvas], [true, ["Objective's success", "Objective's failure"], [], "Creature[]"]);
    assert.ok(!s.sys.vocabulary.blocks.some((x: { fn: string }) => x.fn === made), "another condition could use one with nothing inside");
    assert.ok(!s.sys.vocabulary.paths["e-objective"].some((p: { label: string }) => p.label === "success"), "a condition isn't something to read");
    // Drawn in the Conditions tab: the same one, now with logic, and its node still says what it's given.
    const r = await s.save({ name: "Objective met", examples: [], inputs: [{ id: "input", name: "party", type: "e-creature[]" }], graph: { nodes: [n("inputs", "inputs", []), n("many", "count", [{ from: "inputs", port: "input" }]), n("none", "compare", [{ from: "many" }, { value: 0 }], { op: ">" }), n("result", "result", [{ from: "none" }])] } }, made);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const after = await s.reload();
    assert.ok(!after.conditions.find((c: { id: string }) => c.id === made).empty);
    assert.ok(after.vocabulary.blocks.some((x: { fn: string }) => x.fn === made));
    assert.deepEqual(s.card("k1").rows, [party]);
    assert.match(await s.refused(diagram([creature, objective, node("k1", "Objective met")])), /Objective met reads party inside, so it can't be removed/);
  } finally { await s.t.app.close(); }
});

test("a Door opens when its own condition says so: inputs of any type, renamed and retyped on the node, everywhere at once", async () => {
  const s = await start();
  try {
    const door = entity("e-door", "Door", [asks("d1", "opens when", "k9"), int("d2", "thickness")]), key = entity("e-key", "Key", [int("y1", "teeth")]);
    const metals: Drawn = { id: "e-metals", name: "Metal", kind: "enum", ...at, rows: ["iron", "brass"].map((v) => ({ id: "v:" + v, group: "Values", name: v, type: "" })) };
    const tried = given("k9", "input", "tried", "Key", { kind: "entity", id: "e-key" }), metal = given("k9", "input2", "metal", "Metal", { kind: "enum", id: "e-metals" }), turns = given("k9", "input3", "turns", "Integer", { kind: "primitive", name: "Integer" });
    await s.draw(diagram([door, key, metals, node("k9", "Lock gives", [tried, metal, turns])]));
    const made = s.card("k9").condition as string, inputs = async () => Object.entries((await s.bundle()).formulas).map(([sig, f]: any) => [sig, f.condition.inputs]);
    assert.deepEqual(await inputs(), [[`${made}(input, input2, input3)`, [{ name: "tried", type: "e-key" }, { name: "metal", type: "metal" }, { name: "turns", type: "int" }]]]);
    // The open canvas may not know the condition's id yet, but its card does. A retyped input lets its entity go in the same save.
    await s.draw(diagram([door, metals, node("k9", "Lock opens", [{ ...tried, name: "door", type: "Door[]", fieldType: { kind: "entity", id: "e-door" } }, metal])]));
    assert.deepEqual(await inputs(), [[`${made}(input, input2)`, [{ name: "door", type: "e-door[]" }, { name: "metal", type: "metal" }]]]);
    assert.equal(s.card("e-door").rows[0]!.type, "Lock opens");
    assert.equal(s.sys.conditions[0].name, "Lock opens");
    // What's in use stays, and says where.
    assert.match(await s.refused(diagram([door, metals])), /Door's opens when has a type that's no longer on the canvas/);
    assert.match(JSON.stringify((await s.remove(made)).body), /Lock opens is used by Door's opens when, so it can't be removed/);
    // Taking the node off the canvas leaves the condition; it can be placed again, but only once.
    await s.draw(diagram([entity("e-door", "Door", [int("d2", "thickness")]), metals]));
    assert.equal(s.sys.conditions.length, 1);
    const again = { ...node("k10", "Lock opens"), condition: made };
    assert.match(await s.refused(diagram([entity("e-door", "Door"), metals, again, { ...again, id: "k11" }])), /on the canvas twice/);
    assert.match(await s.refused(diagram([entity("e-door", "Door"), metals, node("k12", "lock opens")])), /already a condition called lock opens/);
  } finally { await s.t.app.close(); }
});

test("a condition with nothing drawn inside waits on a rule, and one a rule uses can't be emptied or given other inputs", async () => {
  const s = await start();
  try {
    const bell = entity("e-bell", "Bell", [{ id: "rung", group: "Publishes", name: "rung", type: "bell:Bell" }, { id: "still", group: "Publishes", name: "still", type: "bell:Bell" }, { id: "h1", group: "Handles", name: "Ring once", type: "", event: "rung", ref: "e-bell" }]);
    const loud = node("k1", "Is loud", [given("k1", "input", "bell", "Bell", { kind: "entity", id: "e-bell" })]);
    await s.draw(diagram([{ ...bell, rows: bell.rows.slice(0, 2) }, loud]));
    const made = s.card("k1").condition as string, out = (id: string, name: string, type: string) => ({ id, group: "Outputs", name, type }), inp = (id: string, name: string, type: string) => ({ id, group: "Inputs", name, type });
    const rule = [bell, loud, { id: "r1", name: "Ring once", kind: "step", operation: "Handler", rule: "h1", ...at, rows: [inp("r-e", "event", "Event"), out("r-p", "publisher", "Bell"), out("r-s", "self", "Bell"), out("r-b", "bell", "Bell"), out("r-t", "triggered", "Signal")] },
      { id: "u1", name: "Is loud", kind: "step", operation: "Condition", condition: made, ...at, rows: [inp("u-b", "bell", "Bell"), out("u-r", "result", "Boolean")] },
      { id: "p1", name: "Publish event", kind: "step", operation: "Publish event", publish: { entity: "e-bell", event: "still" }, ...at, rows: [inp("p-w", "when", "Signal"), inp("p-i", "if", "Boolean"), inp("p-b", "bell", "Bell"), out("p-o", "published", "Signal")] }] as Drawn[];
    const wire = (source: string, sourceHandle: string, target: string, targetHandle: string) => ({ id: sourceHandle + targetHandle, source, sourceHandle, target, targetHandle });
    const wires = [wire("r1", "r-t", "p1", "p-w"), wire("r1", "r-b", "p1", "p-b"), wire("r1", "r-b", "u1", "u-b"), wire("u1", "u-r", "p1", "p-i")];
    await s.draw(diagram(rule, wires));
    assert.match(s.sys.drawn[0].problem.words, /Is loud has nothing drawn inside yet/);
    const inputs = [{ id: "input", name: "bell", type: "e-bell" }], empty = { nodes: [n("inputs", "inputs", []), n("result", "result", [{ open: true }])] };
    assert.equal((await s.save({ name: "Is loud", examples: [], inputs, graph: { nodes: [n("inputs", "inputs", []), n("e", "equals", [{ from: "inputs", port: "input" }, { from: "inputs", port: "input" }]), n("result", "result", [{ from: "e" }])] } }, made)).status, 200);
    assert.equal((await s.reload()).drawn[0].problem, null);
    assert.match(JSON.stringify((await s.save({ name: "Is loud", examples: [], inputs, graph: empty }, made)).body), /so it needs something drawn inside/);
    assert.match(await s.refused(diagram(rule.map((c) => (c.id === "k1" ? { ...c, rows: [...c.rows, given("k1", "input2", "ear", "Integer", { kind: "primitive", name: "Integer" })] } : c)), wires)), /is used by .*so its inputs can't change/);
  } finally { await s.t.app.close(); }
});
