/**
 * Hazards and triggers a system has an entity for: its rules hear of someone coming into one, leaving it, or being in it
 * for another second, and what they do is all that happens. The platform's own traps are for systems that don't.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { SightController } from "../src/f6b.sight.ts";
import { askMove, change, diagram, type Drawn, entity, event, field, grants, handler, handles, inp, interrupts, number, out, plain, read, requests, start, step, where, wired } from "./drawing.ts";
import { table } from "./table.ts";

type S = Awaited<ReturnType<typeof start>>;
type T = Awaited<ReturnType<typeof table>>;
const get = (id: string, name: string, type: string, of: string, words: string, fld: string) => read(id, words, [name, type, { root: of, owner: of, field: fld }]);
const secondOf = (s: S, t: T) => async () => {
  const me = (await t.ok("/me", s.gm)).id, scope = await s.t.repos.scopes.prove(me, { worldId: t.w.split("/").at(-1), campaignId: t.campaign, runId: t.run } as never, "gm");
  return s.t.app.get(SightController).second(scope as never);
};
const values = async (t: T) => (await t.log()).filter((e) => e.type === "value").map((e) => `${e.name} ${e.what} ${e.from} ${e.to}`).reverse();
const idsOf = async (t: T) => Object.fromEntries(Object.entries(await t.tokens()).map(([k, x]) => [k, x.id]));
const answer = async (t: T, who: string, label: string) => {
  const r = (await t.ok(t.r + "/sight", t.who[who]!)).rolls.find((x: any) => x.label === label);
  assert.ok(r, `${who} has ${label}`);
  return (await t.ok(`${t.r}/sight/rolls/${r.id}/roll`, t.who[who]!, {})).done;
};
const walk = async (t: T, who: string, to: { x: number; y: number }, by = who) => t.ok(`${t.r}/sight/tokens/${encodeURIComponent((await t.tokens())[who]!.id)}/move`, t.who[by]!, { to });
const pit = (more: object = {}) => ({ name: "Old pit", shape: { kind: "rect", a: { x: 12, y: -5 }, b: { x: 15, y: 5 } }, stops: true, damage: "9d9", ...more });

/** Runners who chase 10 ft a second, and a Snare the hazards are; what its rules do is `more`. */
const snares = (more: Drawn[], ...wires: string[]) => diagram([
  entity("runner", "Runner", [plain("hp", "health"), grants("g", "chase", "Chase"), handles("h1", "Chase", "chase", "e1")], { stands: "all", values: { hp: 20 } }),
  entity("chase", "Chase", [plain("c1", "seconds"), field("c2", "target", "Runner", { kind: "entity", id: "runner" }), event("e1", "chasing", "chase:Chase, by:Runner", "second", "c1")], { values: { c1: 5 } }),
  entity("snare", "Snare", [plain("n", "caught"), event("in", "sprung", "snare:Snare, who:Runner", "enters"), event("on", "burning", "snare:Snare, who:Runner", "inside"), event("off", "left", "snare:Snare, who:Runner", "leaves"),
    handles("h2", "Spring", "snare", "in"), handles("h3", "Burn", "snare", "on"), handles("h4", "Free", "snare", "off")], { stands: "hazards", values: { n: 0 } }),
  handler("run", "h1", [["chase", "Chase"], ["by", "Runner"]]), get("ct", "target", "Runner", "chase", "Chase", "c2"), where("at"), number("ten", 10), askMove("go"), ...more,
], wired("run.triggered > go.when", "run.by > go.thing", "run.chase > ct.source", "ct.target > at.thing", "at.position > go.to", "ten.value > go.most", ...wires));
const sprung = handler("spring", "h2", [["snare", "Snare"], ["who", "Runner"]]), count = change("count", { owner: "snare", field: "n", type: "Number", way: "gain", value: 1 });

test("a snare on a chase: its save is rolled in that second, the walk stands, and the chase goes on once it's in", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(snares([sprung, count, step("d", "Constant", [out("d.value", "value", "Dice formula")], { dice: "1d6 + 1" }), requests("save", "Dodge"), change("hurt", { owner: "runner", field: "hp", type: "Number", way: "lose", value: 0 })],
      "spring.triggered > save.when", "spring.who > save.who", "d.value > save.roll", "save.rolled > hurt.when", "spring.who > hurt.target", "save.total > hurt.value", "hurt.changed > count.when", "spring.snare > count.target"));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 100, y: 0 }, Cy: { x: 0, y: 60 } }, hazards: [pit()] }), second = secondOf(s, t), ids = await idsOf(t);
    for (const who of ["Ada", "Cy"]) assert.equal((await t.declare(who, "action:chase", { target: { token: ids.Ben! } })).status, 200);
    await second();
    assert.deepEqual([(await t.spots()).Ada, (await t.sight("Ada")).rolls], [[10, 0], []]);
    await second();
    // Into it at 12 ft and out at 15, in one second: asked once, and nothing of the platform's own trap.
    assert.deepEqual([(await t.spots()).Ada, (await t.sight("Ada")).rolls.map((x: any) => x.label)], [[20, 0], ["Dodge"]]);
    const cy = (await t.spots()).Cy;
    await second();
    assert.deepEqual((await t.spots()).Ada, [20, 0], "only Ada stands still for it");
    assert.notDeepEqual((await t.spots()).Cy, cy);
    const { total } = await answer(t, "Ada", "Dodge");
    assert.deepEqual(await values(t), [`Ada Health 20 ${20 - total}`, "Old pit Caught 0 1"], "the snare keeps its own values too");
    assert.deepEqual((await t.log()).filter((e) => e.type === "went-off").map((e) => `${e.name} ${e.what}`), ["Ada Old pit"]);
    await second();
    assert.deepEqual([(await t.spots()).Ada, (await t.ok(t.r + "/sight", s.gm)).holds], [[30, 0], []]);
  } finally { await s.t.app.close(); }
});

test("a snare whose rule interrupts: the walk ends where it came in, the action is over, and two in one second are each caught", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(snares([sprung, interrupts("stop"), count], "spring.triggered > stop.when", "spring.who > stop.action", "stop.interrupted > count.when", "spring.snare > count.target"));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 5, y: 0 }, Ben: { x: 100, y: 0 }, Cy: { x: 5, y: 2 } }, hazards: [pit()] }), second = secondOf(s, t), ids = await idsOf(t);
    for (const who of ["Ada", "Cy"]) assert.equal((await t.declare(who, "action:chase", { target: { token: ids.Ben! } })).status, 200);
    await second();
    for (const who of ["Ada", "Cy"]) { const [x] = (await t.spots())[who]!; assert.ok(x >= 12 && x < 12.1, `${who} at ${x}`); }
    assert.deepEqual([(await t.sight("Ada")).doing, await values(t)], [[], ["Old pit Caught 0 1", "Old pit Caught 1 2"]]);
    assert.deepEqual((await t.log()).filter((e) => e.type === "action").map((e) => e.how).filter((h) => h === "completed"), []);
    await second();
    assert.deepEqual([(await values(t)).length, (await t.ok(t.r + "/sight", s.gm)).holds], [2, []]);
  } finally { await s.t.app.close(); }
});

test("every second someone's in it, with no action under way: its seconds go by on their own, and stop once they've left", async () => {
  const s = await start(undefined, undefined, 30);
  try {
    await s.draw(snares([handler("burn", "h3", [["snare", "Snare"], ["who", "Runner"]]), change("hurt", { owner: "runner", field: "hp", type: "Number", way: "lose", value: 1 }), handler("free", "h4", [["snare", "Snare"], ["who", "Runner"]]), count],
      "burn.triggered > hurt.when", "burn.who > hurt.target", "free.triggered > count.when", "free.snare > count.target"));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 40, y: 0 } }, hazards: [pit()] });
    await new Promise((r) => setTimeout(r, 120));
    assert.deepEqual(await values(t), []);
    await walk(t, "Ada", { x: 13, y: 0 }, "gm");
    await t.sight("Ada");
    for (let i = 0; i < 100 && (await values(t)).length < 3; i++) await new Promise((r) => setTimeout(r, 30));
    assert.deepEqual((await values(t)).slice(0, 3), ["Ada Health 20 19", "Ada Health 19 18", "Ada Health 18 17"]);
    await walk(t, "Ada", { x: 0, y: 0 }, "gm");
    const left = await values(t); assert.equal(left.filter((v) => v.startsWith("Old pit")).join(), "Old pit Caught 0 1");
    await new Promise((r) => setTimeout(r, 200));
    assert.deepEqual(await values(t), left, "nothing more once nobody's in it");
  } finally { await s.t.app.close(); }
});

test("in another model: triggers are flower beds, and hazards nothing says are anything go on as they did", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(diagram([
      entity("bee", "Bee", [plain("p", "pollen")], { stands: "all", values: { p: 0 } }),
      entity("bed", "Flower bed", [plain("v", "visits"), event("in", "visited", "bed:Flower bed, bee:Bee", "enters"), handles("h", "Visit", "bed", "in")], { values: { v: 0 } }), entity("roses", "Roses", [], { kindOf: "bed", stands: "triggers", values: { v: 5 } }),
      handler("on", "h", [["bed", "Flower bed"], ["bee", "Bee"]]), change("up", { owner: "bee", field: "p", type: "Number", way: "gain", value: 2 }), change("n", { owner: "bed", field: "v", type: "Number", way: "gain", value: 1 }),
    ], wired("on.triggered > up.when", "on.bee > up.target", "up.changed > n.when", "on.bed > n.target")));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 } }, triggers: [{ name: "By the wall", shape: { kind: "line", a: { x: 5, y: -5 }, b: { x: 5, y: 5 } }, steps: [{ do: "stop", target: null }] }], hazards: [pit({ damage: "" })] });
    await walk(t, "Ada", { x: 30, y: 0 });
    assert.deepEqual(await values(t), ["Ada Pollen 0 2", "By the wall Visits 5 6"]);
    assert.deepEqual((await t.ok(t.r + "/sight", s.gm)).holds.map((h: any) => h.cause), [{ kind: "hazard", name: "Old pit" }], "the pit holds the walk as ever");
  } finally { await s.t.app.close(); }
});
