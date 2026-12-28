/** A system from nothing: completely empty, then its entities, events, condition and rule drawn on the canvas are the system's own. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_CREATURE } from "@wanderlust/contracts";
import { loadSystem } from "@wanderlust/engine/system/interpreter";
import { setUp } from "./helpers.ts";

const port = (id: string, group: string, name: string, type = "", more = {}) => ({ id, group, name, type, ...more });
const at = { position: { x: 0, y: 0 } };
const creature = (rows: object[], name = "Creature") => ({ id: "c1", name, kind: "entity", ...at, rows });
const health = port("f1", "Fields", "health", "Number", { fieldType: { kind: "primitive", name: "Number" } });
const changed = port("e1", "Publishes", "Health changed", "creature:Creature, health before:Number"), down = port("e2", "Publishes", "Went down", "creature:Creature");
const doc = (cards: object[], wires: string[][] = []) => ({ version: 1, cards, wires: wires.map(([source, sourceHandle, target, targetHandle], i) => ({ id: "w" + i, source, sourceHandle, target, targetHandle })) });
const handles = port("h1", "Handles", "Going down", "", { ref: "c1", event: "e1" });
const steps = (condition: string, type = "Creature") => [
  { id: "when", name: "Going down", kind: "step", operation: "Handler", rule: "h1", ...at, rows: [port("event", "Inputs", "event", "Event"), port("publisher", "Outputs", "publisher", type), port("self", "Outputs", "self", type),
    port("who", "Outputs", "creature", type), port("was", "Outputs", "health before", "Number"), port("triggered", "Outputs", "triggered", "Signal")] },
  { id: "test", name: "Just went down", kind: "step", operation: "Condition", condition, ...at, rows: [port("c", "Inputs", "creature", type), port("b", "Inputs", "before", "Number"), port("r", "Outputs", "result", "Boolean")] },
  { id: "publish", name: "Went down", kind: "step", operation: "Publish event", publish: { entity: "c1", event: "e2" }, ...at, rows: [port("then", "Inputs", "when", "Signal"), port("if", "Inputs", "if", "Boolean"), port("whom", "Inputs", "creature", type)] },
];
const wires = [["c1", "h1", "when", "event"], ["when", "triggered", "publish", "then"], ["when", "who", "publish", "whom"], ["when", "who", "test", "c"], ["when", "was", "test", "b"], ["test", "r", "publish", "if"]];

async function start() {
  const t = await setUp([]), gm = await t.token("email|gm", "loren@example.test");
  const call = (path: string, json?: unknown, method = json === undefined ? "GET" : "POST") => t.call(path, gm, method === "GET" ? {} : { method, json });
  const ok = async (path: string, json?: unknown, method?: string) => { const r = await call(path, json, method); assert.ok(r.status < 300, `${path}: ${JSON.stringify(r.body)}`); return r.body; };
  await ok(`/admin/users/${(await ok("/me")).id}/roles/designer`, undefined, "PUT");
  let sys = await ok("/systems", { name: "From nothing" });
  const put = (diagram: unknown) => call(`/systems/${sys.id}/diagram`, { diagram, revision: sys.revision }, "PUT");
  return { t, call, ok, get sys() { return sys; }, set sys(s) { sys = s; }, put,
    draw: async (diagram: unknown) => { const r = await put(diagram); assert.equal(r.status, 200, JSON.stringify(r.body)); return (sys = r.body); },
    refused: async (diagram: unknown) => JSON.stringify((await put(diagram)).body),
    stored: async () => (await t.repos.systems.byId((await ok("/me")).id as never, sys.id))!.bundle as any };
}
const justWentDown = { name: "Just went down", examples: [], inputs: [{ id: "creature", name: "creature", type: "c1" }, { id: "before", name: "before", type: "int" }],
  graph: { nodes: [{ id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "health", kind: "read", path: ["health"], x: 200, y: 0, in: [{ from: "inputs", port: "creature" }] },
    { id: "now", kind: "compare", op: "<=", x: 300, y: 0, in: [{ from: "health" }, { value: 0 }] }, { id: "was", kind: "compare", op: ">", x: 300, y: 200, in: [{ from: "inputs", port: "before" }, { value: 0 }] },
    { id: "both", kind: "all", x: 600, y: 0, in: [{ from: "now" }, { from: "was" }] }, { id: "result", kind: "result", x: 900, y: 0, in: [{ from: "both" }] }] } };

test("a new system has only what the app has outside any system, saves that way, and can be opened again", async () => {
  const s = await start();
  try {
    const empty = (v: any) => assert.deepEqual([v.kinds.filter((k: any) => !k.id.startsWith("app-")), v.attributes, v.enums, v.conditions, v.filters, v.formulas, v.rules, v.written, v.vocabulary.blocks.filter((b: any) => !["diceFrom", "positionOf", "feetBetween", "pointToward", "pointAway"].includes(b.fn)), v.lists.flatMap((l: any) => l.values), v.lists.flatMap((l: any) => l.groups ?? [])], [[], [], [], [], [], [], [], [], [], [], []]); // "Make dice" is a step of the canvas, like Add: nothing of a system's own
    empty(s.sys);
    const app = ["World: name owner", "Campaign: name world", "Campaign Instance: campaign gm players", "Player: name"], has = (v: any) => v.kinds.map((k: any) => `${k.name}: ${k.fields.map((f: any) => f.name).join(" ")}`);
    assert.deepEqual(has(s.sys), app);
    assert.deepEqual(s.sys.vocabulary.types.map((x: any) => x.canvas).filter((x: string) => !/World|Campaign|Player/.test(x)), ["Number", "Text", "Boolean", "Dice formula", "Position", "Number[]", "Text[]", "Boolean[]", "Dice formula[]", "Position[]"], "only plain values, and lists of them, to build with");
    const b = await s.stored();
    assert.deepEqual([b.lists, Object.keys(b.kinds), b.formulas, b.events, b.rules, b.specs, b.dice], [{}, ["app-world", "app-campaign", "app-instance", "app-player"], {}, {}, [], [], undefined]);
    // None of them can be taken off it, or lose what the app fills in; a new name is kept.
    empty(await s.draw(doc([])));
    assert.deepEqual(has(s.sys), app);
    const cards = s.sys.diagram.cards;
    await s.draw(doc(cards.map((c: any) => c.app === "instance" ? { ...c, name: "Playthrough", rows: c.rows.filter((r: any) => r.name !== "gm") } : c)));
    empty(await s.ok(`/systems/${s.sys.id}`));
    assert.deepEqual(has(s.sys), app.map((x) => x.replace("Campaign Instance: campaign gm players", "Playthrough: campaign players gm")));
  } finally { await s.t.app.close(); }
});

test("what's drawn is the system's: a condition reads it, a rule runs on it, and what's in use can't be removed", async () => {
  const s = await start();
  try {
    await s.draw(doc([creature([health, changed, down])]));
    assert.deepEqual(s.sys.kinds.filter((k: any) => !k.id.startsWith("app-")).map((k: any) => [k.name, k.fields.map((f: any) => f.name + ":" + f.type), k.events.map((e: any) => e.phrase)]), [["Creature", ["health:int"], ["Health changed", "Went down"]]]);
    s.sys = await s.ok(`/systems/${s.sys.id}/conditions`, { revision: s.sys.revision, condition: justWentDown });
    const all = (rows = [health, changed, down, handles], name = "Creature") => doc([creature(rows, name), ...steps(s.sys.conditions[0].id, name)], wires);
    await s.draw(all());
    assert.deepEqual((await s.ok(`/systems/${s.sys.id}`)).drawn, [{ card: "when", problem: null }]);

    const play = async (health: number, before: number) => loadSystem(await s.stored(), {} as never).handle({ type: "e1", creature: { name: "Ben", health }, healthBefore: before }).events.map((e: any) => e.type);
    assert.deepEqual([await play(0, 5), await play(2, 5), await play(0, 0)], [["e1", "e2"], ["e1"], ["e1"]]);

    assert.match(await s.refused(all([changed, down, handles])), /Creature's health is used by Just went down, so it can't be removed/);
    assert.match(await s.refused(all([health, changed, handles])), /“Went down” is used by a Publish event step, so it can't be removed/);
    assert.match(await s.refused(doc([])), /Creature is used by Just went down, so it can't be removed/);

    // New names: nothing that uses them notices.
    const renamed = (r: any) => ({ ...r, type: r.type.replace("Creature", "Being") });
    await s.draw(all([{ ...health, name: "Hit points" }, { ...renamed(changed), name: "Hurt" }, renamed(down), handles], "Being"));
    assert.deepEqual([s.sys.drawn[0].problem, ...s.sys.kinds.filter((k: any) => !k.id.startsWith("app-")).slice(0, 1).flatMap((k: any) => [k.name, k.events[0].phrase])], [null, "Being", "Hurt"]);
    assert.deepEqual(s.sys.vocabulary.paths.c1.map((p: any) => p.label), ["hit points"]);
    assert.deepEqual(await play(0, 5), ["e1", "e2"]);
  } finally { await s.t.app.close(); }
});

test("a world on a system with no health roll doesn't offer one, and says so if asked", async () => {
  const s = await start();
  try {
    const w = `/worlds/${(await s.ok("/worlds", { name: "W", systemId: s.sys.id })).id}`;
    await s.ok(`${w}/home`); await s.ok(`${w}/home/lists`);
    const p = await s.ok(`${w}/creatures`, { fields: { ...NEW_CREATURE, name: "Person", type: "humanoid", health: "5d1" } });
    await s.ok(`${w}/versions`, {});
    const c = `${w}/campaigns/${(await s.ok(`${w}/campaigns`, { name: "C" })).id}`;
    const ben = await s.ok(`${c}/characters`, { fields: { name: "Ben", creature: p.id, rank: null, own: {} } });
    await s.ok(`${c}/versions`, {});
    const r = `${c}/runs/${(await s.ok(`${c}/runs`, { name: "R" })).id}`;
    assert.equal((await s.ok(`${r}/roster`)).rollsHealth, false);
    const asked = await s.call(`${r}/characters/${ben.id}/health/roll`, {});
    assert.deepEqual([asked.status, asked.body.reason], [422, "no-health-roll"]);
  } finally { await s.t.app.close(); }
});

test("a system from before gets them when it's opened, without being changed until it's saved; one already drawn is used", async () => {
  const s = await start();
  try {
    const { diagram: _, ...old } = await s.stored(), me = (await s.ok("/me")).id;
    const world = { id: "mine", name: "world", kind: "entity", ...at, rows: [port("o", "Relationships", "Owner", "Nobody"), port("a", "Fields", "age", "Number", { fieldType: { kind: "primitive", name: "Number" } })] };
    await s.t.repos.systems.change(me as never, s.sys.id, s.sys.revision, { bundle: { ...old, kinds: {}, diagram: doc([world]) } });
    const v = await s.ok(`/systems/${s.sys.id}`);
    assert.deepEqual(v.kinds.map((k: any) => `${k.id} ${k.name}: ${k.fields.map((f: any) => f.name).join(" ")}`), ["mine world: owner age name", "app-campaign Campaign: name world", "app-instance Campaign Instance: campaign gm players", "app-player Player: name"]);
    assert.equal((await s.stored()).diagram.cards.length, 1, "opening it changes nothing");
    s.sys = v;
    await s.draw(v.diagram);
    assert.equal((await s.stored()).diagram.cards.length, 4);
  } finally { await s.t.app.close(); }
});
