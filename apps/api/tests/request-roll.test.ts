/**
 * Request Roll: a rule has someone make a roll and goes on with what it comes to. Until it's in, nothing of what the
 * rules make of that event has happened; then all of it does, once.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { SightController } from "../src/f6b.sight.ts";
import { askMove, change, diagram, mapOf, values as valuesOf, type Drawn, entity, event, field, grants, handler, handles, inp, out, plain, publish, read, requests, start, step, where, wired } from "./drawing.ts";
import { RUN_QUEUE, type RunQueue } from "../src/runs.queue.ts";
import { setUp } from "./helpers.ts";
import { table } from "./table.ts";

type S = Awaited<ReturnType<typeof start>>;
type T = Awaited<ReturnType<typeof table>>;
const is = (kind: string) => ({ kind: "entity", id: kind });
const get = (id: string, name: string, type: string, of: string, words: string, fld: string) => read(id, words, [name, type, { root: of, owner: of, field: fld }]);
const secondOf = (s: S, t: T) => async () => {
  const me = (await t.ok("/me", s.gm)).id, scope = await s.t.repos.scopes.prove(me, { worldId: t.w.split("/").at(-1), campaignId: t.campaign, runId: t.run } as never, "gm");
  return s.t.app.get(SightController).second(scope as never);
};
const values = async (t: T) => (await t.log()).filter((e) => e.type === "value").map((e) => `${e.name} ${e.what} ${e.from} ${e.to}`).reverse();
const waiting = async (t: T, who: string) => (await t.sight(who)).sight ? (await t.sight(who)).rolls.map((x: any) => `${x.name}: ${x.label} ${x.formula}${x.yours ? "" : " (theirs)"}`) : [];
const answer = async (t: T, who: string, label: string, how = "roll", q = "") => {
  const r = (await t.ok(`${t.r}/sight${q}`, who === "gm" ? t.s.gm : t.who[who])).rolls.find((x: any) => x.label === label);
  assert.ok(r, `${who} has ${label}`);
  return t.call(`${t.r}/sight/rolls/${r.id}/${how}${q}`, who === "gm" ? t.s.gm : t.who[who], {});
};
const dice = (id: string, text: string): Drawn => step(id, "Constant", [out(id + ".value", "value", "Dice formula")], { dice: text });

/** Fighters: a Strike (attack and defense rolled, "resolved" published, another rule takes the health), a Chase, and a save on the way. */
const fighters = (): { cards: Drawn[]; wires: string[] } => ({
  cards: [
    entity("fighter", "Fighter", [plain("hp", "health"), field("df", "defense", "Dice formula", { kind: "primitive", name: "Dice formula" }), grants("g1", "strike", "Strike"), grants("g2", "chase", "Chase"),
      event("done", "attack resolved", "target:Fighter, damage:Number"), handles("h1", "Strike", "strike", "e1"), handles("h2", "Chase", "chase", "e2"), handles("h3", "Resolve", "fighter", "done")], { stands: "all", values: { hp: 20, df: "1d4 + 1" } }),
    entity("strike", "Strike", [plain("s1", "seconds"), field("s2", "target", "Fighter", is("fighter")), event("e1", "striking", "strike:Strike, by:Fighter", "second", "s1")], { values: { s1: 1 } }),
    entity("chase", "Chase", [plain("c1", "seconds"), field("c2", "target", "Fighter", is("fighter")), event("e2", "chasing", "chase:Chase, by:Fighter", "second", "c1")], { values: { c1: 3 } }),
    handler("on", "h1", [["strike", "Strike"], ["by", "Fighter"]]), get("tg", "target", "Fighter", "strike", "Strike", "s2"), get("dd", "defense", "Dice formula", "fighter", "Fighter", "df"), dice("ad", "2d6 + 3"),
    requests("atk", "Attack"), requests("def", "Defense"), step("less", "Calculate", [inp("less.a", "a", "Number"), inp("less.b", "b", "Number"), out("less.result", "result", "Number")], { math: "-" }), publish("tell", "fighter", "done", [["target", "Fighter"], ["damage", "Number"]]),
    handler("hit", "h3", [["target", "Fighter"], ["damage", "Number"]]), change("hurt", { owner: "fighter", field: "hp", type: "Number", way: "lose", value: 0 }),
    handler("run", "h2", [["chase", "Chase"], ["by", "Fighter"]]), get("ct", "target", "Fighter", "chase", "Chase", "c2"), where("at"), requests("save", "Balance"), dice("sd", "1d1 + 4"), askMove("go"),
  ],
  wires: ["on.triggered > atk.when", "on.triggered > def.when", "ad.value > atk.roll", "on.by > atk.who", "on.strike > tg.source", "tg.target > dd.source", "tg.target > def.who", "dd.defense > def.roll", "atk.total > less.a", "def.total > less.b",
    "atk.rolled > tell.when", "tg.target > tell.target", "less.result > tell.damage", "hit.triggered > hurt.when", "hit.target > hurt.target", "hit.damage > hurt.value",
    "run.triggered > save.when", "sd.value > save.roll", "run.by > save.who", "save.rolled > go.when", "run.by > go.thing", "run.chase > ct.source", "ct.target > at.thing", "at.position > go.to", "save.total > go.most"],
});

test("a drawn attack: both roll at once, it's resolved when both are in, and another rule takes the health, once", async () => {
  const s = await start(undefined, undefined, null);
  let again: Awaited<ReturnType<typeof setUp>> | undefined;
  try {
    const { cards, wires } = fighters();
    await s.draw(diagram(cards, wired(...wires)));
    assert.deepEqual(s.problems(), [null, null, null]);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 5, y: 0 } }, creatures: { Bo: { x: 0, y: 30 } } }), second = secondOf(s, t);
    const ids = Object.fromEntries(Object.entries(await t.tokens()).map(([k, x]) => [k, x.id])), at = (k: string) => ({ target: { token: ids[k]! } });
    assert.equal((await t.declare("Ada", "action:strike", at("Ben"))).status, 200);
    await second();
    // Each is asked for their own, both at once; the GM sees both and no health has changed.
    assert.deepEqual([await waiting(t, "Ada"), await waiting(t, "Ben")], [["Ada: Attack 2d6 + 3"], ["Ben: Defense 1d4 + 1"]]);
    assert.deepEqual((await t.ok(t.r + "/sight", s.gm)).rolls.map((x: any) => [x.name, x.yours]), [["Ada", false], ["Ben", false]]);
    await second(); await second();
    assert.deepEqual(await values(t), []);
    const theirs = (await t.sight("Ada")).rolls[0].id;
    assert.equal((await t.call(`${t.r}/sight/rolls/${theirs}/roll`, t.who.Ben, {})).status, 422);
    assert.equal((await t.call(`${t.r}/sight/rolls/${theirs}/drop`, t.who.Ada, {})).status, 422);

    const attack = (await answer(t, "Ada", "Attack")).body.done;
    assert.deepEqual([attack.formula, attack.terms.map((x: any) => [x.term, x.faces?.length])], ["2d6 + 3", [["2d6", 2], ["3", undefined]]]);
    assert.deepEqual(await values(t), [], "the other one isn't in yet");
    // The server stops; the roll is still waited for on another one.
    again = await setUp([], undefined, s.t.repos as never, undefined, undefined, undefined, undefined, null);
    const ben = await again.token("email|Ben", "ben@example.test");
    const t2 = { ...t, call: (path: string, who: string, json?: object) => again!.call(path, who, json ? { method: "POST", json } : {}), ok: async (path: string, who: string) => (await again!.call(path, who)).body, sight: async (n: string) => (await again!.call(t.r + "/sight", t.who[n])).body , who: { ...t.who, Ben: ben } } as unknown as T;
    const defense = (await answer(t2, "Ben", "Defense")).body.done, left = 20 - (attack.total - defense.total);
    assert.deepEqual(await values(t), [`Ben Health 20 ${left}`]);
    assert.equal((await t.call(`${t.r}/sight/rolls/${theirs}/roll`, t.who.Ada, {})).status, 422, "it's made once");
    const log = (await t.log()).filter((e) => e.type === "rule-roll" && e.how === "rolled").map((e) => [e.name, e.label, e.total]).reverse();
    assert.deepEqual(log, [["Ada", "Attack", attack.total], ["Ben", "Defense", defense.total]]);
    await second();
    assert.equal((await t.log()).find((e) => e.type === "action").how, "completed");
    assert.equal((await values(t)).length, 1);

    // A creature nobody plays: its roll is the GM's.
    assert.equal((await t.declare("Ada", "action:strike", at("Bo"))).status, 200);
    await second();
    assert.deepEqual((await t.ok(t.r + "/sight", s.gm)).rolls.map((x: any) => [x.name, x.yours]), [["Ada", false], ["Bo", true]]);
    assert.equal((await answer(t, "gm", "Defense")).status, 200);
    assert.equal((await answer(t, "gm", "Attack")).status, 200, "and the GM can roll for someone");
    assert.match((await values(t))[1]!, /^Bo Health 20 /);

    // Dropped: nothing of that second happens.
    await second();
    assert.equal((await t.declare("Ada", "action:strike", at("Bo"))).status, 200);
    await second();
    assert.equal((await answer(t, "gm", "Attack", "drop")).status, 200);
    assert.deepEqual([(await values(t)).length, (await t.ok(t.r + "/sight", s.gm)).rolls], [2, []]);
    await second();
    assert.equal((await t.log()).find((e) => e.type === "action").how, "completed");
  } finally { await s.t.app.close(); await again?.app.close(); }
});

test("a save during a chase: only that one stands still for it, and goes on from there after what was so then", async () => {
  const s = await start(undefined, undefined, null);
  try {
    const { cards, wires } = fighters();
    await s.draw(diagram(cards, wired(...wires)));
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 60, y: 0 }, Cy: { x: 0, y: 60 } } }), second = secondOf(s, t);
    const ids = Object.fromEntries(Object.entries(await t.tokens()).map(([k, x]) => [k, x.id]));
    for (const [who, target] of [["Ada", "Ben"], ["Cy", "Ben"]] as const) assert.equal((await t.declare(who, "action:chase", { target: { token: ids[target]! } })).status, 200);
    await second();
    assert.deepEqual((await t.spots()).Ada, [0, 0]);
    await answer(t, "Cy", "Balance"); // 1d1 + 4 is always 5
    const cy = (await t.spots()).Cy; assert.notDeepEqual(cy, [0, 60]);
    await second(); await answer(t, "Cy", "Balance");
    assert.notDeepEqual((await t.spots()).Cy, cy, "Cy goes on while Ada's is waited for");
    assert.deepEqual([(await t.spots()).Ada, (await t.sight("Ada")).doing.map((d: any) => d.second)], [[0, 0], [1, 2]].slice(0, 2));
    await answer(t, "Ada", "Balance");
    assert.deepEqual((await t.spots()).Ada, [5, 0]);
    await second(); await answer(t, "Ada", "Balance");
    assert.deepEqual((await t.spots()).Ada, [10, 0], "the seconds it stood still aren't counted");
  } finally { await s.t.app.close(); }
});

test("in another model: a roll of the GM's with no one connected, dice nobody rolls kept, and one that leads to another", async () => {
  const s = await start(undefined, undefined, null);
  try {
    const plant = (more: Drawn[], ...wires: string[]) => diagram([
      entity("plant", "Plant", [plain("p1", "height"), plain("p2", "seeds"), plain("p3", "rain"), event("w", "watered", "plant:Plant, friend:Plant", "declared"), handles("h", "Grow", "plant", "w")], { stands: "all", values: { p1: 1, p2: 0, p3: 0 } }),
      handler("on", "h", [["plant", "Plant"], ["friend", "Plant"]]), ...more], wired(...wires));
    await s.draw(plant([
      dice("d", "1d1 + 1"), requests("sun", "Sun"), change("up", { owner: "plant", field: "p1", type: "Number", way: "gain", value: 0 }),
      dice("rd", "1d1000"), step("rain", "Roll dice", [inp("rain.roll", "roll", "Dice formula"), out("rain.total", "total", "Number")]), step("one", "Constant", [out("one.value", "value", "Number")], { number: 1 }), step("make", "Make dice", [inp("make.count", "count", "Number"), inp("make.sides", "sides", "Number"), out("make.dice", "dice", "Dice formula")]), requests("wind", "Wind"), change("wet", { owner: "plant", field: "p3", type: "Number", way: "gain", value: 0 }), change("seed", { owner: "plant", field: "p2", type: "Number", way: "gain", value: 0 }),
    ], "on.triggered > sun.when", "d.value > sun.roll", "sun.rolled > up.when", "on.plant > up.target", "sun.total > up.value",
    "up.changed > wind.when", "rd.value > rain.roll", "on.friend > wind.who", "one.value > make.count", "rain.total > make.sides", "make.dice > wind.roll", "wind.rolled > seed.when", "on.plant > seed.target", "wind.total > seed.value", "seed.changed > wet.when", "on.plant > wet.target", "rain.total > wet.value"));
    assert.deepEqual(s.problems(), [null]);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 5, y: 0 } } }), ids = Object.fromEntries(Object.entries(await t.tokens()).map(([k, x]) => [k, x.id]));
    const what = (await t.sight("Ada")).sight.declares[0].event;
    assert.equal((await t.declare("Ada", what, { friend: { token: ids.Ben! } })).status, 200);
    assert.deepEqual((await t.ok(t.r + "/sight", s.gm)).rolls.map((x: any) => [x.name, x.label, x.yours]), [["GM", "Sun", true]]);
    await answer(t, "gm", "Sun");
    assert.deepEqual(await values(t), [], "it led to another roll, so nothing has happened yet");
    const [wind] = await waiting(t, "Ben");
    assert.match(wind!, /^Ben: Wind 1d\d+$/);
    const n = (await answer(t, "Ben", "Wind")).body.done.total;
    assert.deepEqual(await values(t), ["Ada Height 1 3", `Ada Seeds 0 ${n}`, `Ada Rain 0 ${wind!.match(/1d(\d+)$/)![1]}`], "each once, and the dice nobody rolls are what they were when it was asked");
  } finally { await s.t.app.close(); }
});

test("an action knows what granted it: two things that grant the same one are two to choose from, each rolled with its own dice", async () => {
  const s = await start(undefined, undefined, null);
  try {
    const DICE = { kind: "primitive", name: "Dice formula" };
    await s.draw(diagram([
      valuesOf("sl", "Slot", "left", "right"),
      entity("arm", "Weapon", [field("a1", "damage", "Dice formula", DICE), grants("g", "hit", "Hit")]), entity("axe", "Axe", [], { kindOf: "arm", values: { a1: "1d1 + 6" } }), entity("club", "Club", [], { kindOf: "arm", values: { a1: "1d1 + 1" } }),
      entity("being", "Being", [plain("hp", "health"), { ...mapOf("eq", "hands", ["sl", "Slot"], ["arm", "Weapon"]), inUse: true }, handles("h", "Hit", "hit", "e")], { stands: "all", values: { hp: 20, "eq/slleft": "axe", "eq/slright": "club" } }),
      entity("hit", "Hit", [plain("s1", "seconds"), field("s2", "target", "Being", is("being")), { ...field("s3", "with", "Weapon", is("arm")), grantor: true }, event("e", "hitting", "hit:Hit, by:Being", "second", "s1")], { values: { s1: 1 } }),
      handler("on", "h", [["hit", "Hit"], ["by", "Being"]]), get("w", "with", "Weapon", "hit", "Hit", "s3"), get("d", "damage", "Dice formula", "arm", "Weapon", "a1"), get("tg", "target", "Being", "hit", "Hit", "s2"), requests("r", "Damage"), change("hurt", { owner: "being", field: "hp", type: "Number", way: "lose", value: 0 }),
    ], wired("on.triggered > r.when", "on.hit > w.source", "w.with > d.source", "d.damage > r.roll", "on.by > r.who", "r.rolled > hurt.when", "on.hit > tg.source", "tg.target > hurt.target", "r.total > hurt.value")));
    assert.deepEqual(s.problems(), [null]);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 5, y: 0 } } }), second = secondOf(s, t), ids = Object.fromEntries(Object.entries(await t.tokens()).map(([k, x]) => [k, x.id]));
    const can = (await t.sight("Ada")).sight.declares as { event: string; words: string; asks: { name: string }[] }[];
    assert.deepEqual(can.map((d) => [d.words, d.asks.map((a) => a.name)]), [["Hit · Axe", ["target"]], ["Hit · Club", ["target"]]]);
    for (const [i, formula] of ["1d1 + 6", "1d1 + 1"].entries()) {
      assert.equal((await t.declare("Ada", can[i]!.event, { target: { token: ids.Ben! } })).status, 200);
      await second();
      assert.deepEqual(await waiting(t, "Ada"), ["Ada: Damage " + formula]);
      await answer(t, "Ada", "Damage"); await second();
    }
    assert.deepEqual(await values(t), ["Ben Health 20 13", "Ben Health 13 11"]);
  } finally { await s.t.app.close(); }
});

test("while everyone waits for a roll no seconds are worked out, however often the run is looked at; they go on once it's in", async () => {
  const s = await start(undefined, undefined, 40);
  try {
    const { cards, wires } = fighters(), quiet = s.t.app.get(RUN_QUEUE) as RunQueue;
    await s.draw(diagram(cards, wired(...wires)));
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 60, y: 0 } } }), ids = Object.fromEntries(Object.entries(await t.tokens()).map(([k, x]) => [k, x.id])), nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
    assert.equal((await t.declare("Ada", "action:chase", { target: { token: ids.Ben! } })).status, 200);
    for (let i = 0; i < 40 && !(await waiting(t, "Ada")).length; i++) await nap(20);
    await nap(100);
    const { handled } = quiet.of(t.run);
    for (let i = 0; i < 40; i++) await t.sight("Ada");
    await nap(100);
    assert.deepEqual([quiet.of(t.run).handled - handled, quiet.of(t.run).busy], [0, 0]);
    await answer(t, "Ada", "Balance");
    for (let i = 0; i < 40 && !(await waiting(t, "Ada")).length; i++) await nap(20);
    assert.deepEqual([(await t.spots()).Ada, (await waiting(t, "Ada")).length], [[5, 0], 1]);
  } finally { await s.t.app.close(); }
});
