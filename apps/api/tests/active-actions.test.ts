/**
 * Actions that stay active on a real map: each its own entity, event and rule. A player chooses one with everything it
 * needs, the platform says so every second it's active, and the system's rules decide what each second does. Four
 * ways of moving, checked every second while their target moves; and a model that has nothing to do with movement.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { SightController } from "../src/f6b.sight.ts";
import type { Values } from "../src/deps.ts";
import { apart, askMove, asks, type Drawn, diagram, entity, event, field, grants, handler, handles, interrupts, n, number, onlyIf, plain, pointing, publish, read, type Row, start, values, wired } from "./drawing.ts";
import { table } from "./table.ts";

type S = Awaited<ReturnType<typeof start>>;
type T = Awaited<ReturnType<typeof table>>;
const PACE = 10;
/** What nothing stores yet: how fast each is, and who can't move. */
const given: Values = (things) => { for (const t of things.values()) { t.speed = PACE; t.stuck = t.name === "Rooted"; } return []; };
const of = (id: string, name: string, kind: string, words: string) => field(id, name, words, kind === "position" ? { kind: "primitive", name: "Position" } : { kind: "entity", id: kind });
const prop = (id: string, name: string, type: string, from: string, root: string, owner: string, fld: string) => read(id, from, [name, type, { root, owner, field: fld }]);

/** Move and its three specializations, each with its own event and rule. Ada's kind of creature gets all four; an onlooker only two. */
async function drawMoves(s: S) {
  const every = (id: string, name: string, words: string) => event(id, words, `action:${name}, mover:Creature`, "second", "m1");
  const model: Drawn[] = [
    entity("move", "Move", [plain("m1", "max seconds"), every("e-move", "Move", "moving"), of("m2", "to", "position", "Position")], { values: { m1: 6 } }),
    ...["Pursue", "Evade", "Follow"].map((k) => { const id = k.toLowerCase(); return entity(id, k, [of(id + "T", "target", "creature", "Creature"), every("e-" + id, k, id + " each second")], { kindOf: "pace" }); }),
    entity("pace", "Paced", [plain("p1", "how long"), event("e-pace", "paced", "action:Paced, mover:Creature", "second", "p1")], { values: { p1: 4 } }),
    entity("creature", "Creature", [plain("c1", "speed"), plain("c2", "stuck", "Boolean"), ...["move", "pursue", "evade", "follow"].map((k) => grants("g-" + k, k, k[0]!.toUpperCase() + k.slice(1))),
      ...["move", "pursue", "evade", "follow"].map((k) => handles("r-" + k, k, k, "e-" + k)), event("caught", "caught", "who:Creature, by:Creature"), handles("r-caught", "Caught", "creature", "caught")], { stands: "creatures" }),
    entity("character", "Character", [], { kindOf: "creature", stands: "characters" })];
  for (const c of model) if (["pursue", "evade", "follow"].includes(c.id)) for (const r of c.rows) if (r.lasts) r.lasts = "p1";
  await s.draw(diagram(model));
  const can = await s.make("condition", "Can move", [{ id: "who", name: "who", type: "creature" }],
    [n("r", "read", [{ from: "inputs", port: "who" }], { path: ["stuck"] }), n("v", "read", [{ from: "inputs", port: "who" }], { path: ["speed"] }), n("o", "compare", [{ from: "v" }, { value: 0 }], { op: ">" }), n("no", "none", [{ from: "r" }]), n("a", "all", [{ from: "o" }, { from: "no" }]), n("result", "result", [{ from: "a" }])]);
  const cards: Drawn[] = [], wires: string[] = [];
  for (const k of ["move", "pursue", "evade", "follow"]) {
    const K = k[0]!.toUpperCase() + k.slice(1);
    cards.push(handler(k + "H", "r-" + k, [["action", K], ["mover", "Creature"]]), asks(k + "Can", can), prop(k + "Speed", "speed", "Number", "Creature", "creature", "creature", "c1"), askMove(k + "Go"));
    wires.push(`${k}H.triggered > ${k}Go.when`, `${k}H.mover > ${k}Can.who`, `${k}Can.result > ${k}Go.if`, `${k}H.mover > ${k}Go.thing`, `${k}H.mover > ${k}Speed.source`, `${k}Speed.speed > ${k}Go.most`);
    if (k === "move") { cards.push(prop("moveTo", "to", "Position", "Move", "move", "move", "m2")); wires.push("moveH.action > moveTo.source", "moveTo.to > moveGo.to"); continue; }
    cards.push(prop(k + "Who", "target", "Creature", K, k, k, k + "T"), prop(k + "There", "position", "Position", "Creature", "creature", "creature", "$position"));
    wires.push(`${k}H.action > ${k}Who.source`, `${k}Who.target > ${k}There.source`);
    if (k === "pursue") wires.push("pursueThere.position > pursueGo.to");
    else {
      cards.push(prop(k + "Here", "position", "Position", "Creature", "creature", "creature", "$position"), pointing(k + "Spot", k === "evade" ? "away from" : "toward"), ...(k === "follow" ? [number("near", 5)] : []));
      wires.push(`${k}H.mover > ${k}Here.source`, `${k}Spot.position > ${k}Go.to`, ...(k === "evade" ? ["evadeHere.position > evadeSpot.from", "evadeThere.position > evadeSpot.other", "evadeSpeed.speed > evadeSpot.feet"] : ["followThere.position > followSpot.from", "followHere.position > followSpot.other", "near.value > followSpot.feet"]));
    }
  }
  // Within five feet when the second begins: the pursuit says so, and another rule, on that, ends it.
  cards.push(prop("pursueHere", "position", "Position", "Creature", "creature", "creature", "$position"), apart("gap"), number("reach", 5), { ...asksCloser("close") }, onlyIf("ifClose"), publish("tell", "creature", "caught", [["who", "Creature"], ["by", "Creature"]]),
    handler("caughtH", "r-caught", [["who", "Creature"], ["by", "Creature"]]), interrupts("stop"));
  wires.push("pursueH.mover > pursueHere.source", "pursueHere.position > gap.from", "pursueThere.position > gap.to", "gap.feet > close.first", "reach.value > close.second", "close.result > ifClose.if", "pursueH.triggered > ifClose.when", "ifClose.yes > tell.when", "pursueWho.target > tell.who", "pursueH.mover > tell.by",
    "caughtH.triggered > stop.when", "caughtH.by > stop.action");
  await s.draw(diagram([...model, ...cards], wired(...wires)));
}
const asksCloser = (id: string): Drawn => ({ id, name: "Less than", kind: "step", operation: "Less than", position: { x: 0, y: 0 }, inclusive: true, rows: [["Inputs", "first", "Number"], ["Inputs", "second", "Number"], ["Outputs", "result", "Boolean"]].map(([group, name, type]) => ({ id: `${id}.${name}`, group, name, type })) as Row[] });

/** One second passes, as the clock would let it. */
const secondOf = (s: S, t: T) => async () => {
  const me = (await t.ok("/me", s.gm)).id, scope = await s.t.repos.scopes.prove(me, { worldId: t.w.split("/").at(-1), campaignId: t.campaign, runId: t.run } as never, "gm");
  return s.t.app.get(SightController).second(scope as never);
};
const said = async (r: Promise<{ status: number; body: any }>) => { const { status, body } = await r; return [status, body.message]; };

test("four movements on a map, each its own action, event and rule, with a target that keeps moving", async () => {
  const s = await start(given, undefined, null);
  try {
    await drawMoves(s);
    assert.deepEqual(s.problems(), [null, null, null, null, null]);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 40, y: 0 }, Rooted: { x: 0, y: -50 } }, creatures: { Bo: { x: 0, y: 60 } } }), second = secondOf(s, t);
    const ids = Object.fromEntries(Object.entries(await t.tokens()).map(([k, x]) => [k, { token: x.id }])), to = (x: number, y: number) => ({ to: { spot: { x, y } } });
    const mine = (await t.sight("Ada")).sight;
    assert.equal(mine.ruled, true);
    assert.deepEqual(mine.declares.map((d: any) => [d.event, d.words, d.problem, d.asks.map((a: any) => [a.name, a.token, a.spot])]), [
      ["action:move", "Move", null, [["to", false, true]]], ...["pursue", "evade", "follow"].map((k) => ["action:" + k, k[0]!.toUpperCase() + k.slice(1), null, [["target", true, false]]])]);

    // Ben walks away while Ada pursues: every second Ada goes toward where Ben was as that second began.
    assert.equal((await t.declare("Ben", "action:move", to(40, 45))).status, 200);
    assert.equal((await t.declare("Ada", "action:pursue", { target: ids.Ben! })).status, 200);
    assert.deepEqual((await t.spots()).Ada, [0, 0], "nothing moves until a second passes");
    let ada = [0, 0], ben = [40, 0];
    for (let i = 1; i <= 4; i++) {
      assert.equal(await second(), true);
      const now = await t.spots(), far = Math.hypot(ben[0]! - ada[0]!, ben[1]! - ada[1]!), step = Math.min(PACE, far);
      const want = [ada[0]! + ((ben[0]! - ada[0]!) * step) / far, ada[1]! + ((ben[1]! - ada[1]!) * step) / far];
      assert.ok(Math.hypot(now.Ada![0] - want[0]!, now.Ada![1] - want[1]!) < 0.03, `second ${i}: ${now.Ada} for ${want}`);
      assert.deepEqual(now.Ben, [40, Math.min(45, i * 10)]);
      assert.ok(Math.abs((await t.tokens()).Ada!.walk!.feetPerSecond - step) < 0.03, "the whole of it in one second");
      ada = now.Ada!; ben = now.Ben!;
    }
    assert.deepEqual((await t.sight("Ada")).doing.find((d: any) => d.token === ids.Ada!.token), { token: ids.Ada!.token, words: "Pursue", second: 4, seconds: 4 });
    assert.deepEqual(await said(t.declare("Ada", "action:move", to(0, 0))), [422, "Ada's Pursue isn't over yet."]);
    // Pursue's four seconds are used up: it ends and Ada stays, while Ben's six go on.
    await second();
    assert.deepEqual([(await t.spots()).Ada, (await t.spots()).Ben], [ada, [40, 45]]);
    const over = (await t.log()).find((e) => e.type === "action" && e.how !== "started");
    assert.deepEqual([over.name, over.what, over.how, over.seconds, over.feet], ["Ada", "Pursue", "completed", 4, 40]);
    assert.ok(!(await t.log()).some((e) => e.type === "moved" && !e.put), "a second's walk isn't a line of the log");
    await second(); await second();
    assert.equal(await second(), false, "nothing is active, so no second passes");
    assert.deepEqual((await t.sight("Ada")).doing, []);

    // Caught: within five feet as a second begins, another rule interrupts the pursuit.
    await t.reset();
    await t.ok(`${t.r}/sight/tokens/${encodeURIComponent(ids.Ada!.token)}/put`, s.gm, { to: { x: 22, y: 0 } });
    assert.equal((await t.declare("Ada", "action:pursue", { target: ids.Ben! })).status, 200);
    await second(); assert.deepEqual((await t.spots()).Ada, [32, 0]);
    await second(); assert.deepEqual((await t.spots()).Ada, [40, 0]);
    await second();
    assert.deepEqual((({ name, how, seconds, feet }) => [name, how, seconds, feet])((await t.log()).find((e) => e.type === "action")), ["Ada", "interrupted", 3, 18]);
    assert.equal(await second(), false);

    // Evade runs from where the other is each second; Follow stays five feet short.
    await t.reset();
    assert.equal((await t.declare("Ada", "action:evade", { target: ids.Ben! })).status, 200);
    assert.equal((await t.declare("gm", "action:follow", { target: ids.Ada! }, `?acting=${encodeURIComponent(ids.Bo!.token)}`)).status, 200);
    const trail: number[][] = [];
    for (let i = 0; i < 4; i++) { await second(); const now = await t.spots(); trail.push([...now.Ada!, ...now.Bo!]); }
    assert.deepEqual(trail.map((x) => x.slice(0, 2)), [[-10, 0], [-20, 0], [-30, 0], [-40, 0]]);
    // Both read the start of the second: Bo's first is toward where Ada stood, not where Ada went in it.
    assert.deepEqual(trail[0]!.slice(2), [0, 50]);
    for (const [i, x] of trail.entries()) if (i) {
      const [ax, ay] = trail[i - 1]!, [, , bx, by] = trail[i - 1]!, far = Math.hypot(ax! - bx!, ay! - by!) - 5, step = Math.min(PACE, far);
      assert.ok(Math.hypot(x[2]! - bx! - ((ax! - bx!) * step) / (far + 5), x[3]! - by! - ((ay! - by!) * step) / (far + 5)) < 0.05, `Bo's second ${i + 1}`);
    }
    await second();

    // Can move says no: the action is active, and nothing moves.
    await t.reset();
    assert.equal((await t.declare("Rooted", "action:move", to(0, -20))).status, 200);
    for (let i = 0; i < 6; i++) assert.equal(await second(), true);
    await second();
    assert.deepEqual((await t.spots()).Rooted, [0, -50]);
    assert.deepEqual((({ how, seconds, feet }) => [how, seconds, feet])((await t.log()).find((e) => e.type === "action")), ["completed", 6, 0]);

    // What's sent for it is checked, and only while a session is on.
    assert.deepEqual(await said(t.declare("Ada", "action:pursue", {})), [422, "Choose the target."]);
    assert.deepEqual(await said(t.declare("Ada", "action:paced", {})), [422, "That isn't something you can do."]);
  } finally { await s.t.app.close(); }
});

test("a restart in the middle: the run's log has the action, so its seconds go on where they were", async () => {
  const s = await start(given, undefined, null);
  let again: S | undefined;
  try {
    await drawMoves(s);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 } } });
    assert.equal((await t.declare("Ada", "action:move", { to: { spot: { x: 0, y: 60 } } })).status, 200);
    await secondOf(s, t)(); await secondOf(s, t)();
    assert.deepEqual((await t.spots()).Ada, [0, 20]);
    // Another server on the same stores, this time with a clock of its own: looking at the run is enough.
    const { setUp } = await import("./helpers.ts");
    const other = await setUp([], undefined, s.t.repos as never, undefined, undefined, undefined, given, 40), who = await other.token("email|gm", "loren@example.test");
    again = { t: other } as never;
    const look = async () => (await other.call(t.r + "/sight", who)).body;
    assert.deepEqual((await look()).doing.map((d: any) => [d.words, d.second]), [["Move", 2]]);
    for (let i = 0; i < 100 && (await look()).doing.length; i++) await new Promise((r) => setTimeout(r, 20));
    const end = await look();
    assert.deepEqual(end.tokens.find((x: any) => x.name === "Ada").at, { x: 0, y: 60 });
    const log = (await other.call(t.r, who)).body.log.map((e: any) => e.what).filter((e: any) => e.type === "action");
    assert.deepEqual(log.map((e: any) => [e.how, e.seconds, e.feet]), [["completed", 6, 60], ["started", 6, 0]]);
  } finally { await s.t.app.close(); await again?.t.app.close(); }
});

test("nothing to do with movement: each entity is offered what it grants, and no other", async () => {
  const s = await start(undefined, undefined, null);
  try {
    const song = (more: object = {}) => entity("song", "Song", [plain("s1", "verses"), field("s2", "tone", "Tone", { kind: "enum", id: "tone" }), field("s3", "loud", "Boolean", { kind: "primitive", name: "Boolean" }), event("e-song", "sung", "what:Song, singer:Folk", "second", "s1")], more);
    const doc = (more?: object, rows: Row[] = []) => diagram([values("tone", "Tone", "low", "high"), song(more),
      entity("nap", "Nap", [plain("n1", "minutes"), event("e-nap", "napped", "nap:Nap, who:Beast", "second", "n1")], { values: { n1: 3 } }),
      entity("folk", "Folk", [grants("g1", "song", "Song"), event("heard", "a verse was sung", "by:Folk"), handles("h", "Sing", "song", "e-song"), ...rows], { stands: "characters" }), entity("beast", "Beast", [grants("g2", "nap", "Nap")], { stands: "creatures" }),
      handler("on", "h", [["what", "Song"], ["singer", "Folk"]]), prop("r", "loud", "Boolean", "Song", "song", "song", "s3"), publish("p", "folk", "heard", [["by", "Folk"]])], wired("on.triggered > p.when", "on.singer > p.by", "on.what > r.source", "r.loud > p.if"));
    // Only an action can be granted, said in words.
    const no = await s.t.call(`/systems/${s.sys.id}/diagram`, s.gm, { method: "PUT", json: { diagram: doc(undefined, [grants("g3", "beast", "Beast")]), revision: s.sys.revision } });
    assert.equal(no.status >= 400, true);
    assert.match(JSON.stringify(no.body), /Folk grants Beast, which isn't an action/);
    await s.draw(doc({ values: { s2: "tonelow" } }));
    assert.deepEqual(s.problems(), [null]);
    const t = await table(s, { players: { Ada: { x: 10, y: 10 } }, creatures: { Bo: { x: 20, y: 10 } } }), second = secondOf(s, t);
    const bo = (await t.tokens()).Bo!.id, before = await t.spots(), beast = `?acting=${encodeURIComponent(bo)}`;
    const { sight } = await t.sight("Ada");
    assert.equal(sight.ruled, false);
    assert.deepEqual(sight.declares.map((d: any) => [d.words, d.asks.map((a: any) => a.label)]), [["Song", ["Verses", "Loud"]]], "the tone is the action's own");
    assert.deepEqual((await t.ok(`${t.r}/sight${beast}`, s.gm)).sight.declares.map((d: any) => [d.words, d.asks]), [["Nap", []]]);
    assert.deepEqual(await said(t.declare("Ada", "action:nap", {})), [422, "That isn't something you can do."]);
    assert.deepEqual(await said(t.declare("gm", "action:song", { verses: 2, loud: { option: "true" } }, beast)), [422, "That isn't something you can do."]);
    assert.deepEqual(await said(t.declare("Ada", "action:song", { verses: 0, loud: { option: "true" } })), [422, "Song has to last more than 0 seconds."]);
    assert.equal((await t.declare("Ada", "action:song", { verses: 2, loud: { option: "true" } })).status, 200);
    assert.equal((await t.declare("gm", "action:nap", {}, beast)).status, 200);
    for (let i = 0; i < 4; i++) assert.equal(await second(), true);
    assert.equal(await second(), false);
    assert.deepEqual((await t.log()).filter((e) => e.type === "action" || e.type === "rule").map((e) => e.words ?? `${e.name} ${e.what} ${e.how} ${e.seconds}`).reverse(),
      ["Ada Song started 2", "Bo Nap started 3", "a verse was sung.", "a verse was sung.", "Ada Song completed 2", "Bo Nap completed 3"]);
    assert.deepEqual(await t.spots(), before);
  } finally { await s.t.app.close(); }
});
