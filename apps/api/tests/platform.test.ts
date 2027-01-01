/** Opening a world starts it: the system's own World hears that it's ready, sets itself up, and is what a command on the game is given to. */
import assert from "node:assert/strict";
import test from "node:test";
import { withBuiltIns, WORLD_READY } from "@wanderlust/engine/system/platform";
import { change, diagram, entity, type Drawn, field, handler, handles, holds, inp, number, out, plain, read, start, step, wired } from "./drawing.ts";
import { command, create, starts } from "./live-models.ts";
import { setUp } from "./helpers.ts";
import { table } from "./table.ts";

const one = (id: string, name: string, of: string, words: string) => field(id, name, words, { kind: "entity", id: of });
const put = (id: string, fld: string, type: string) => holds(id, { owner: "world", field: fld, type, way: "becomes" }, type);
/** A World that makes its Gamemaster of whoever runs it, and a command only that one can give. */
function model(more: { steps?: Drawn[]; wires?: string[] } = {}) {
  const drawn = withBuiltIns(diagram([
    entity("user", "User"), entity("master", "Gamemaster", [one("m-user", "user", "user", "User")]),
    entity("world", "World", [one("w-owner", "owner", "user", "User"), one("w-gm", "gamemaster", "master", "Gamemaster"), plain("w-asked", "checks asked"), command("c-ask", "Ask for a check"), handles("h-ready", "Set up", "platform", WORLD_READY)]),
    handler("ready", "h-ready", [["world", "World"], ["gmUser", "User"]]), create("made", "master", "Gamemaster", [["user", "User", "m-user"]]), put("own", "w-owner", "User"), put("run", "w-gm", "Gamemaster"),
    starts("ask", "c-ask", "World"), read("who", "World", ["gamemaster", "Gamemaster", { root: "world", owner: "world", field: "w-gm" }]), read("whose", "Gamemaster", ["user", "User", { root: "master", owner: "master", field: "m-user" }]),
    step("same", "Equal to", [inp("same.first", "first", "Any"), inp("same.second", "second", "Any"), out("same.result", "result", "Boolean"), out("same.a", "first", "Any"), out("same.b", "second", "Any")]),
    number("un", 1), change("up", { owner: "world", field: "w-asked", type: "Number", way: "gain", value: 0 }), ...(more.steps ?? []),
  ], wired("ready.triggered > own.when", "ready.world > own.target", "ready.gmUser > own.value", "ready.gmUser > made.user", "ready.triggered > run.when", "ready.world > run.target", "made.created > run.value",
    "ask.self > who.source", "who.gamemaster > whose.source", "whose.user > same.first", "ask.player > same.second", "same.result > ask.available when", "ask.triggered > up.when", "ask.self > up.target", "un.value > up.value", ...(more.wires ?? [])))) as any;
  drawn.cards.find((c: any) => c.app === "platform").rows.find((r: any) => r.id === WORLD_READY).type = "world:World, gmUser:User";
  drawn.cards.find((c: any) => c.id === "ask").rows.find((r: any) => r.name === "player").type = "User";
  return drawn;
}
const said = (w: any) => Object.fromEntries(w.world.values.map((v: any) => [v.name, v.words]));

test("opening a world starts it: its World makes its own Gamemaster, the same one each time, and only that one can ask for a check", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(model());
    assert.deepEqual(s.problems(), s.problems().map(() => null));
    const t = await table(s, { players: { Ada: { x: 0, y: 0 } } }), w = t.r.match(/^\/worlds\/[^/]+/)![0], open = () => t.ok(w + "/start", s.gm, {});
    const first = await open(), me = (await t.ok("/me", s.gm)).name ?? "The GM";
    assert.deepEqual([first.problem, first.world.name, first.world.what], [null, "Throwaway world", "World"]);
    assert.deepEqual(said(first), { System: "From nothing", Owner: me, Gamemaster: "Gamemaster", "Checks asked": "nothing", Characters: "nothing", Creatures: "nothing", Items: "nothing", Effects: "nothing" });
    assert.deepEqual(await open(), first);
    // A run has the world in it, set up the same way.
    const live = async (who: string) => (await t.ok(t.r + "/live", t.who[who]!)).things as any[], world = async (who = "gm") => (await live(who)).find((x) => x.what === "World");
    assert.deepEqual((await live("gm")).filter((x) => x.what === "Gamemaster").map((x) => x.values), [[{ name: "User", words: me }]]);
    assert.deepEqual([(await world()).commands.map((c: any) => c.name), (await world("Ada")).commands], [["Ask for a check"], []]);
    const ask = (who: string) => t.call(t.r + "/live/command", t.who[who]!, { on: "world", command: "c-ask", given: {} });
    assert.equal((await ask("Ada")).body.message, "Ask for a check can't be given now, or not by you.");
    for (const n of ["1", "2"]) { const r = await ask("gm"); assert.ok(r.status < 300, JSON.stringify(r.body)); assert.equal(r.body.things.find((x: any) => x.what === "World").values.find((v: any) => v.name === "Checks asked").words, n); }
    // What happened stays with the run, on a server that's just begun too; the world itself is as it was.
    const again = await setUp([], undefined, s.t.repos), gm = await again.token("email|gm", "loren@example.test"), things = (await again.call(t.r + "/live", gm)).body.things as any[];
    assert.deepEqual([things.find((x) => x.what === "World").values.find((v: any) => v.name === "Checks asked").words, things.filter((x) => x.what === "Gamemaster").length], ["2", 1]);
    assert.equal(said(await open())["Checks asked"], "nothing");
    await again.app.close();
  } finally { await s.t.app.close(); }
});

test("a world of a system with nothing drawn on it just knows its system; one that rolls as it starts says it can't", async () => {
  const s = await start(undefined, undefined, null);
  try {
    const ok = async (path: string, json: object) => (await s.t.call(path, s.gm, { method: "POST", json })).body;
    await s.draw(diagram([]));
    const w = "/worlds/" + (await ok("/worlds", { name: "Plain", systemId: s.sys.id })).id;
    assert.deepEqual(await ok(w + "/start", {}), { world: { name: "Plain", what: "World", values: [{ name: "System", words: "From nothing" }, { name: "Characters", words: "nothing" }, { name: "Creatures", words: "nothing" }, { name: "Items", words: "nothing" }, { name: "Effects", words: "nothing" }] }, campaign: null, problem: null });
    await s.draw(model({ steps: [step("d", "Constant", [out("d.value", "value", "Dice formula")], { dice: "1d20" }), step("rd", "Roll dice", [inp("rd.formula", "formula", "Dice formula"), out("rd.total", "total", "Number")]), change("luck", { owner: "world", field: "w-asked", type: "Number", way: "gain", value: 0 })],
      wires: ["d.value > rd.formula", "rd.total > luck.value", "ready.triggered > luck.when", "ready.world > luck.target"] }));
    const r = await ok(w + "/start", {});
    assert.deepEqual([r.problem, said(r).Owner], ["Nothing can be rolled while a world starts.", "nothing"]);
  } finally { await s.t.app.close(); }
});
