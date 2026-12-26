/** An entity's field can have the shape of a condition: what one is given, and no condition. Each thing brings its own. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { setUp } from "./helpers.ts";

const at = { position: { x: 0, y: 0 } };
type Row = { id: string; [k: string]: unknown };
type Drawn = { id: string; name: string; kind: string; rows: Row[]; [k: string]: unknown };
const field = (id: string, name: string, type: string, fieldType: object): Row => ({ id, group: "Fields", name, type, fieldType });
const plain = (name: string) => ({ kind: "primitive", name });
const int = (id: string, name: string) => field(id, name, "Integer", plain("Integer"));
const entity = (id: string, name: string, rows: Row[] = []): Drawn => ({ id, name, kind: "entity", ...at, rows });
const asks = (id: string, name: string, inputs: object[] = []) => field(id, name, "Condition", { kind: "condition", inputs });
const metals: Drawn = { id: "e-metals", name: "Metal", kind: "enum", ...at, rows: ["iron", "brass"].map((v) => ({ id: "v:" + v, group: "Values", name: v, type: "" })) };
const diagram = (cards: Drawn[]) => ({ version: 1, cards, wires: [] });
const party = { id: "input", name: "party", type: { kind: "entity", id: "e-creature" }, many: true };

async function start() {
  const t = await setUp([]), gm = await t.token("email|gm", "loren@example.test");
  const call = (path: string, json?: unknown, method = json === undefined ? "GET" : "POST") => t.call(path, gm, method === "GET" ? {} : { method, json });
  const ok = async (path: string, json?: unknown, method?: string) => { const r = await call(path, json, method); assert.ok(r.status < 300, `${path}: ${JSON.stringify(r.body)}`); return r.body; };
  const me = (await ok("/me")).id;
  await ok(`/admin/users/${me}/roles/designer`, undefined, "PUT");
  const stored = async () => (await t.repos.systems.byId(me as never, s.sys.id))!;
  const s = { t, sys: await ok("/systems", { name: "From nothing" }),
    put: (d: unknown) => call(`/systems/${s.sys.id}/diagram`, { diagram: d, revision: s.sys.revision }, "PUT"),
    draw: async (d: unknown) => { const r = await s.put(d); assert.equal(r.status, 200, JSON.stringify(r.body)); return (s.sys = r.body); },
    refused: async (d: unknown) => { const r = await s.put(d); assert.ok(r.status >= 400, "it was saved"); return JSON.stringify(r.body); },
    remove: (id: string) => call(`/systems/${s.sys.id}/conditions/${id}/remove`, { revision: s.sys.revision }),
    reload: async () => (s.sys = await ok(`/systems/${s.sys.id}`)),
    row: (id: string) => s.sys.diagram.cards.flatMap((c: Drawn) => c.rows).find((r: Row) => r.id === id) as Row,
    bundle: async () => (await stored()).bundle as any,
    /** The system as an older version of the app left it. */
    older: async (parts: object) => { const was = await stored(); await t.repos.systems.change(me as never, s.sys.id as never, was.revision, { bundle: { ...was.bundle, ...parts } }); return s.reload(); } };
  return s;
}

test("a field says what its condition is given: stored in the field's type, making no condition, and following every name", async () => {
  const s = await start();
  try {
    const creature = entity("e-creature", "Creature", [int("c1", "health")]), objective = (inputs: object[]) => entity("e-objective", "Objective", [asks("o1", "success", inputs), asks("o2", "failure")]);
    await s.draw(diagram([creature, objective([party])]));
    const kinds = (await s.bundle()).kinds;
    assert.deepEqual(kinds["e-objective"].fields.success, { type: "condition", name: "success", row: "o1", given: [{ id: "input", name: "party", type: "e-creature[]" }] });
    assert.deepEqual(kinds["e-objective"].fields.failure.given, []);
    await s.reload();
    assert.deepEqual([s.sys.conditions, s.sys.diagram.cards.length], [[], 2]);
    assert.deepEqual([s.row("o1").type, s.row("o2").type], ["Condition, given party (Many Creature)", "Condition"]);
    assert.ok(!s.sys.vocabulary.paths["e-objective"].some((p: { label: string }) => ["success", "failure"].includes(p.label)), "a condition isn't something to read");
    await s.draw(diagram([{ ...creature, name: "Being" }, objective([{ ...party, name: "group" }])]));
    assert.equal(s.row("o1").type, "Condition, given group (Many Being)");
  } finally { await s.t.app.close(); }
});

test("a Door opens when its own condition says so: inputs of every kind, and what they use can't go", async () => {
  const s = await start();
  try {
    const key = entity("e-key", "Key", [int("y1", "teeth")]);
    const given = [{ id: "input", name: "tried", type: { kind: "entity", id: "e-key" } }, { id: "input2", name: "metal", type: { kind: "enum", id: "e-metals" } }, { id: "input3", name: "turns", type: plain("Integer") }];
    const door = (inputs: object[]) => entity("e-door", "Door", [asks("d1", "opens when", inputs)]);
    await s.draw(diagram([door(given), key, metals]));
    assert.deepEqual((await s.bundle()).kinds["e-door"].fields.opensWhen.given.map((g: { type: string }) => g.type), ["e-key", "metal", "int"]);
    assert.equal(s.row("d1").type, "Condition, given tried (Key), metal (Metal) and turns (Integer)");
    assert.match(await s.refused(diagram([door(given), metals])), /Door's opens when has a type that's no longer on the canvas/);
    assert.match(await s.refused(diagram([door(given), key])), /Door's opens when has a type that's no longer on the canvas/);
    assert.match(await s.refused(diagram([door([given[0]!, { ...given[2]!, name: "Tried" }]), key, metals])), /Door's opens when is given Tried twice/);
    assert.match(await s.refused(diagram([door([{ ...given[2]!, name: " " }]), key, metals])), /each input needs a name/);
    await s.draw(diagram([door([given[2]!]), metals]));
  } finally { await s.t.app.close(); }
});

test("a system saved with condition nodes opens with each field given what its node was, and keeps every condition", async () => {
  const s = await start();
  try {
    await s.older(JSON.parse(fs.readFileSync(new URL("fixtures/condition-nodes.json", import.meta.url), "utf8")));
    assert.ok(s.sys.diagram.cards.every((c: Drawn) => c.kind !== "condition"));
    assert.deepEqual(["o1", "o2", "d1"].map((r) => s.row(r).type), ["Condition, given party (Many Creature)", "Condition, given party (Many Creature)", "Condition, given tried (Key), metal (Metal) and turns (Integer)"]);
    assert.deepEqual(s.sys.conditions.map((c: { name: string; rows: { text: string }[] }) => [c.name, c.rows.map((r) => r.text).join()]).slice(0, 2), [["Objective met", "how many party is more than 0"], ["Objective failed", "no"]]);
    assert.deepEqual(s.sys.conditions.map((c: { inputs: { name: string }[] }) => c.inputs.map((i) => i.name)), [["party"], ["party"], ["tried", "metal", "turns"], ["bell"]]);
    // The next save keeps it so, and a condition no longer wanted can go.
    await s.draw(s.sys.diagram);
    const b = await s.bundle();
    assert.deepEqual(b.kinds["e-door"].fields.opensWhen, { type: "condition", name: "opens when", row: "d1", given: [{ id: "input", name: "tried", type: "e-key" }, { id: "input2", name: "metal", type: "metal" }, { id: "input3", name: "turns", type: "int" }] });
    assert.ok(!/condition<|"empty"/.test(JSON.stringify(b)));
    const gone = await s.remove("spare");
    assert.equal(gone.status < 300, true, JSON.stringify(gone.body));
    assert.equal(gone.body.conditions.length, 3);
  } finally { await s.t.app.close(); }
});
