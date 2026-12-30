/** An entity's field can hold a condition. The system says only that: each thing brings its own. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { setUp } from "./helpers.ts";

const at = { position: { x: 0, y: 0 } };
type Row = { id: string; [k: string]: unknown };
type Drawn = { id: string; name: string; kind: string; rows: Row[]; [k: string]: unknown };
const field = (id: string, name: string, type: string, fieldType: object): Row => ({ id, group: "Fields", name, type, fieldType });
const plain = (name: string) => ({ kind: "primitive", name });
const int = (id: string, name: string) => field(id, name, "Number", plain("Number"));
const entity = (id: string, name: string, rows: Row[] = []): Drawn => ({ id, name, kind: "entity", ...at, rows });
const asks = (id: string, name: string, more: object = {}) => field(id, name, "Condition", { kind: "condition", ...more });
const diagram = (cards: Drawn[]) => ({ version: 1, cards, wires: [] });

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

test("a field holds a condition: the system says only that, making no condition and nothing to read", async () => {
  const s = await start();
  try {
    await s.draw(diagram([entity("e-door", "Gate", [asks("d1", "opens when"), asks("d2", "breaks when"), int("d3", "width")])]));
    assert.deepEqual((await s.bundle()).kinds["e-door"].fields.opensWhen, { type: "condition", name: "opens when", row: "d1" });
    await s.reload();
    assert.deepEqual([s.sys.conditions, s.sys.diagram.cards.filter((c: any) => !c.app).length, s.row("d1").type, s.row("d1").fieldType], [[], 1, "Condition", { kind: "condition" }]);
    assert.deepEqual(s.sys.vocabulary.paths["e-door"].map((p: { label: string }) => p.label), ["width"]);
  } finally { await s.t.app.close(); }
});

test("a field saved with what its condition is given opens as just a condition, and the next save drops the rest", async () => {
  const s = await start();
  try {
    const key = entity("e-key", "Key", [int("y1", "teeth")]);
    await s.draw(diagram([entity("e-door", "Door", [asks("d1", "opens when")]), key]));
    const was = await s.bundle(), diagram2 = structuredClone(was.diagram), kinds = structuredClone(was.kinds);
    diagram2.cards[0].rows[0] = { ...diagram2.cards[0].rows[0], type: "Condition, given tried (Many Key)", fieldType: { kind: "condition", inputs: [{ id: "input", name: "tried", type: { kind: "entity", id: "e-key" }, many: true }] } };
    kinds["e-door"].fields.opensWhen.given = [{ id: "input", name: "tried", type: "e-key[]" }];
    await s.older({ diagram: diagram2, kinds });
    assert.equal(s.row("d1").type, "Condition");
    await s.draw({ ...s.sys.diagram, cards: s.sys.diagram.cards.filter((c: Drawn) => c.id !== "e-key") }); // nothing holds on to Key
    const b = await s.bundle();
    assert.deepEqual(b.kinds["e-door"].fields.opensWhen, { type: "condition", name: "opens when", row: "d1" });
    assert.deepEqual(b.diagram.cards[0].rows[0].fieldType, { kind: "condition" });
  } finally { await s.t.app.close(); }
});

test("a system saved with condition nodes opens with each field just a condition, and keeps every condition", async () => {
  const s = await start();
  try {
    await s.older({ ...JSON.parse(fs.readFileSync(new URL("fixtures/condition-nodes.json", import.meta.url), "utf8")), events: {} });
    assert.ok(s.sys.diagram.cards.every((c: Drawn) => c.kind !== "condition"));
    assert.deepEqual(["o1", "o2", "d1"].map((r) => s.row(r).type), ["Condition", "Condition", "Condition"]);
    assert.deepEqual(s.sys.conditions.map((c: { name: string; rows: { text: string }[] }) => [c.name, c.rows.map((r) => r.text).join()]).slice(0, 2), [["Objective met", "how many party is more than 0"], ["Objective failed", "no"]]);
    assert.deepEqual(s.sys.conditions.map((c: { inputs: { name: string }[] }) => c.inputs.map((i) => i.name)), [["party"], ["party"], ["tried", "metal", "turns"], ["bell"]]);
    // The next save keeps it so, and a condition no longer wanted can go.
    await s.draw(s.sys.diagram);
    const b = await s.bundle();
    assert.deepEqual(b.kinds["e-door"].fields.opensWhen, { type: "condition", name: "opens when", row: "d1" });
    assert.ok(!/condition<|"empty"/.test(JSON.stringify(b)));
    const gone = await s.remove("spare");
    assert.equal(gone.status < 300, true, JSON.stringify(gone.body));
    assert.equal(gone.body.conditions.length, 3);
  } finally { await s.t.app.close(); }
});
