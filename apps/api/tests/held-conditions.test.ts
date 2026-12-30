/** A thing in a world brings a condition of its own, and the system's rules ask it when something in the run changes. */
import assert from "node:assert/strict";
import test from "node:test";
import { withBuiltIns } from "@wanderlust/engine/system/platform";
import { change, diagram, type Drawn, eachOwn, entity, field, handles, holds, listOf, n, number, picked, plain, publish, event, read, start, values, wired } from "./drawing.ts";
import { command, starts } from "./live-models.ts";
import { table } from "./table.ts";

const CHANGED = "app-run-stateChanged", RUN = "app-run";
const asks = (id: string, name: string) => field(id, name, "Condition", { kind: "condition" }), state = field("o-state", "state", "State", { kind: "enum", id: "state" });
const becomes = (id: string) => holds(id, { owner: "objective", field: "o-state", type: "State", way: "becomes" }, "State");
const asked = (id: string, name: string, row: string) => read(id, "Objective", [name, "Boolean", { root: "objective", owner: "objective", field: row }]);
/** Objectives with a condition each for how they end, and one rule for all of them; items that are found. `loop`: a rule that never stops changing what it hears of. */
const model = (loop = false) => {
  const drawn = withBuiltIns(diagram([
    values("state", "State", "in progress", "succeeded", "failed"),
    entity("item", "Item", [plain("i-name", "name", "Text"), plain("i-found", "times found")]),
    entity("objective", "Objective", [plain("o-name", "name", "Text"), state, asks("o-win", "success"), asks("o-lose", "failure"), handles("h-ch", "Check", RUN, CHANGED)]),
    eachOwn("on", "h-ch", "Objective", [["run", "Run"]]), asked("win", "success", "o-win"), asked("lose", "failure", "o-lose"), ...picked("won", "state", "State", "succeeded"), ...picked("lost", "state", "State", "failed"), becomes("yes"), becomes("no"),
    eachOwn("tell", "h-tell", "Run", [["run", "Run"]]), publish("say", RUN, "e-noted", [["run", "Run"]]),
    starts("find", "k-find", "Run", [["item", "Item"], ["times", "Number"]]), change("plus", { owner: "item", field: "i-found", type: "Number", way: "gain", value: 0 }),
    ...(loop ? [eachOwn("again", "h-loop", "Run", [["run", "Run"]]), number("un", 1), change("more", { owner: RUN, field: "r-count", type: "Number", way: "gain", value: 0 })] : []),
  ], wired("on.self > win.source", "on.self > lose.source", "on.triggered > yes.when", "win.success > yes.if", "on.self > yes.target", "won.value > yes.value", "wonAll.values > won.enum", "on.triggered > no.when", "lose.failure > no.if", "on.self > no.target", "lost.value > no.value", "lostAll.values > lost.enum",
    "tell.triggered > say.when", "tell.self > say.run", "find.triggered > plus.when", "find.item > plus.target", "find.times > plus.value", ...(loop ? ["again.triggered > more.when", "again.self > more.target", "un.value > more.value"] : [])))) as { cards: Drawn[] };
  const the = (app: string) => drawn.cards.find((c) => c.app === app)!;
  assert.equal(the("run").id, RUN);
  the("world").rows.push(listOf("w-items", "items", "item", "Item"), listOf("w-objectives", "objectives", "objective", "Objective"));
  the("run").rows.push(plain("r-count", "count"), event("e-noted", "noted", "run:Run"), handles("h-tell", "Tell", RUN, CHANGED), command("k-find", "Find", "item:Item, times:Number"), ...(loop ? [handles("h-loop", "Loop", RUN, CHANGED)] : []));
  return drawn;
};
const found = (id: string, path: string[], least: number) => [n("r", "read", [{ from: "inputs", port: id }], { path }), n("c", "compare", [{ from: "r" }, { value: least }], { op: ">=" }), n("result", "result", [{ from: "c" }])];
const own = (name: string, inputs: object[], nodes: object[]) => ({ name, inputs, examples: [], graph: { nodes: [n("inputs", "inputs", []), ...nodes] } });

async function playing(loop = false) {
  const s = await start(undefined, undefined, null);
  try { return await ready(s, loop); } catch (e) { await s.t.app.close(); throw e; }
}
async function ready(s: Awaited<ReturnType<typeof start>>, loop: boolean) {
  await s.draw(model(loop));
  assert.deepEqual(s.problems().filter(Boolean), []);
  assert.deepEqual(s.sys.drawn.flatMap((d: any) => d.note ?? []), [], "each thing hears of a change for itself");
  const is = await s.make("condition", "Item found", [{ id: "item", name: "item", type: "item" }], found("item", ["timesFound"], 1));
  const t = await table(s, { players: { Ada: { x: 0, y: 0 } } }), kept = t.w + "/holds";
  const add = async (list: string, kind: string, vals: object) => (await t.ok(kept, s.gm, { in: list, is: kind, values: vals })) as any;
  const look = async () => (await t.ok(t.r + "/live", s.gm)) as any, find = (item: string, times: number) => t.ok(t.r + "/live/command", s.gm, { on: "instance", command: "k-find", given: { item: "thing:" + item, times } });
  const states = async () => Object.fromEntries((await look()).things.filter((x: any) => x.what === "Objective").map((x: any) => [x.name, x.values.find((v: any) => v.name === "State")?.words]));
  const said = async () => (await t.log()).filter((e) => e.type === "rule" && !/^The GM/.test(e.words)).map((e) => e.words);
  return { s, t, is, kept, add, look, find, states, said };
}

test("each objective in a world has its own way to succeed or fail, picked or drawn, and one rule sets how it stands when that changes in the run", async () => {
  const { s, t, is, kept, add, look, find, states, said } = await playing();
  try {
    const ring = await add("items", "item", { name: "Ring" }), sword = await add("items", "item", { name: "Sword" });
    const twice = own("Found too often", [{ id: "it", name: "it", type: "item" }, { id: "most", name: "most", type: "int" }], [n("r", "read", [{ from: "inputs", port: "it" }], { path: ["timesFound"] }), n("c", "compare", [{ from: "r" }, { from: "inputs", port: "most" }], { op: ">=" }), n("result", "result", [{ from: "c" }])]);
    const a = await add("objectives", "objective", { name: "The ring", state: "in progress", success: { condition: is.id, with: { item: ring.id } }, failure: null });
    assert.deepEqual(a.values.success, { condition: is.id, with: { item: ring.id } });
    const b = await add("objectives", "objective", { name: "The sword", state: "in progress", success: null, failure: { drawn: twice, with: { it: sword.id, most: 3 } } });
    assert.deepEqual([b.values.failure.drawn.name, b.values.failure.with], ["Found too often", { it: sword.id, most: 3 }]);
    await add("objectives", "objective", { name: "Unsaid", state: "in progress", success: { condition: is.id, with: {} } });
    await t.catchUp();
    const before = (await said()).length, told = async () => (await said()).length - before;
    const at = async () => Object.values(await states()).map((w) => String(w).toLowerCase());
    assert.deepEqual([(await look()).problems, await at()], [[], ["in progress", "in progress", "in progress"]]);

    await find(ring.id, 1);
    assert.deepEqual([await at(), await told()], [["succeeded", "in progress", "in progress"], 2], "it's told again of what the first changed");
    await find(sword.id, 2);
    assert.deepEqual([await at(), await told()], [["succeeded", "in progress", "in progress"], 3]);
    await find(sword.id, 0);
    assert.equal(await told(), 3, "nothing changed, so nothing is told");
    await find(sword.id, 1);
    assert.deepEqual([await at(), await told()], [["succeeded", "failed", "in progress"], 5]);

    // What a condition is given is a link: with the ring gone, the condition stays and is given nothing.
    const lists = await t.ok(kept, s.gm) as any[], one = lists.find((l) => l.key === "objectives").things.find((x: any) => x.name === "The ring");
    assert.deepEqual(one.values.success, { condition: is.id, with: { item: ring.id } });
    assert.equal((await s.t.call(`${kept}/${ring.id}`, s.gm, { method: "DELETE", ifMatch: ring.revision })).status, 204);
    assert.deepEqual((await t.ok(kept, s.gm) as any[]).find((l) => l.key === "objectives").things.find((x: any) => x.name === "The ring").values.success, { condition: is.id, with: { item: null } });
  } finally { await s.t.app.close(); }
});

test("a condition that isn't one, or is given what it doesn't take, isn't kept, and says why", async () => {
  const { s, t, is, kept, add } = await playing();
  try {
    const ring = await add("items", "item", { name: "Ring" }), goal = await add("objectives", "objective", { name: "Goal" });
    const asks = await t.ok(kept + "/asks", s.gm) as any;
    assert.deepEqual([asks.conditions, asks.types.item.type, asks.types.item.of, asks.types[RUN].app], [[{ id: is.id, name: "Item found", inputs: [{ id: "item", name: "item", type: "item" }] }], "pick", ["item"], "run"]);
    for (const [success, why] of [
      [{ condition: "nope", with: {} }, /doesn’t have that condition/], [{ condition: is.id, with: { other: 1 } }, /takes nothing called other/], [{ condition: is.id, with: { item: goal.id } }, /.+/],
      [{ drawn: own("", [], [n("result", "result", [{ open: true }])]), with: {} }, /name/], [{ drawn: own("Half", [], [n("result", "result", [{ open: true }])]), with: {} }, /.+/],
    ] as const) {
      const r = await t.call(kept, s.gm, { in: "objectives", is: "objective", values: { name: "Bad", success } });
      assert.equal(r.status, 400, JSON.stringify([success, r.body])); assert.match(r.body.message, why);
    }
    assert.deepEqual((await add("objectives", "objective", { name: "Itself", success: { condition: is.id, with: { item: "self" } } })).values.success, { condition: is.id, with: { item: null } }, "an objective isn't an item");
    // One of the objective itself.
    const mine = await add("objectives", "objective", { name: "Mine", success: { drawn: own("Named", [{ id: "me", name: "me", type: "objective" }], [n("r", "read", [{ from: "inputs", port: "me" }], { path: ["name"] }), n("c", "compare", [{ from: "r" }, { value: "Mine" }], { op: "==" }), n("result", "result", [{ from: "c" }])]), with: { me: "self" } } });
    assert.deepEqual(mine.values.success.with, { me: "self" });
    await t.catchUp();
    await t.ok(t.r + "/live/command", s.gm, { on: "instance", command: "k-find", given: { item: "thing:" + ring.id, times: 1 } });
    const v = (await t.ok(t.r + "/live", s.gm) as any).things.find((x: any) => x.name === "Mine").values;
    assert.equal(v.find((x: any) => x.name === "State").words.toLowerCase(), "succeeded");
    assert.equal(v.find((x: any) => x.name === "Success").words, "Named");
  } finally { await s.t.app.close(); }
});

test("rules that never stop changing something are stopped: none of it is kept, the log says so, and what set them off stands", async () => {
  const { s, t, add, look, find, said } = await playing(true);
  try {
    const ring = await add("items", "item", { name: "Ring" });
    await t.catchUp();
    const was = (await said()).length;
    await find(ring.id, 1);
    const v = await look(), of = (name: string, field: string) => v.things.find((x: any) => x.name === name)?.values.find((x: any) => x.name === field)?.words;
    assert.equal(of("Ring", "Times found"), "1");
    assert.deepEqual([(await said()).length - was, /kept changing/.test((await said())[0]), of("Throwaway run", "Count") ?? "nothing"], [1, true, "nothing"]);
  } finally { await s.t.app.close(); }
});

test("a run is played on its campaign as it was published: what the world or the campaign has become since isn't in it until the run is updated", async () => {
  const { s, t, add, look, find } = await playing();
  try {
    const mine = t.c + "/holds", items = async () => (await look()).things.filter((x: any) => x.what === "Item").map((x: any) => [x.name, x.values.find((v: any) => v.name === "Times found")?.words]).sort();
    const ring = await add("items", "item", { name: "Ring" });
    assert.deepEqual(await items(), [], "it's in the world, and not yet in what's played");
    await t.catchUp();
    assert.deepEqual(await items(), [["Ring", "nothing"]]);
    await find(ring.id, 2);

    // The campaign has a copy of its own, a character and a name for its ring; the world goes on.
    const own = (await t.ok(mine, s.gm) as any[]).find((l) => l.key === "items").things[0], who = (await t.ok(mine, s.gm) as any[]).find((l) => l.key === "campaign:characters").can[0].id;
    await s.t.call(`${mine}/${ring.id}`, s.gm, { method: "PATCH", json: { values: { ...own.values, name: "The One Ring" } }, ifMatch: own.revision });
    await t.ok(mine, s.gm, { in: "campaign:characters", is: who, values: { name: "Vex" } });
    await add("items", "item", { name: "Sword" });
    assert.deepEqual(await items(), [["Ring", "2"]]);
    await t.ok(t.r + "/rebase", s.gm, { to: (await t.ok(t.c + "/versions", s.gm, {}) as any).number });
    const now = (await look()) as any, campaign = now.things.filter((x: any) => x.what === "Campaign");
    assert.deepEqual([now.problems, await items(), campaign.length, campaign[0].values.find((v: any) => v.name === "Characters")?.words], [[], [["The One Ring", "2"]], 1, "Vex"], "what happened in the run stays, and there's one campaign");
  } finally { await s.t.app.close(); }
});
