/**
 * A drawn system played on a map: a player declares one of the system's own events, its rules say where to go, and the
 * token walks there. The four movement rules on a map with a wall, a window, a closed room and a trap; a system that
 * has nothing to do with movement; and rules that never stop. Real token positions, before and after.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { clearPath } from "@wanderlust/engine/movement";
import type { Values } from "../src/deps.ts";
import { askMove, diagram, entity, event, handler, handles, plain, publish, start, values, wired } from "./drawing.ts";
import { fourMoves } from "./four-moves.ts";
import { lengthOf, table } from "./table.ts";

/** What nothing stores yet: each one's speed, who follows Ben, and the actions there are to choose from. */
const given: Values = (things) => {
  for (const t of things.values()) t.movement = { speeds: { walk: 30 }, actions: [] };
  const named = (n: string) => [...things.values()].filter((t) => t.name === n);
  for (const ben of named("Ben")) ben.followers = named("Cleo");
  return [["Move", {}], ["Evade", { strategy: "evade" }], ["Follow", { strategy: "follow" }], ["Pursue", { strategy: "pursue" }]].map(([name, more]) => ({ $is: "move", name: name as string, method: "walk", ...(more as object) }));
};
const window = (a: number[], b: number[]) => ({ kind: "window", a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] } });
const wall = { kind: "wall", a: { x: 15, y: 25 }, b: { x: 60, y: 25 } };
const panes = [window([20, -20], [20, 14]), window([-40, -40], [-30, -40]), window([-30, -40], [-30, -30]), window([-30, -30], [-40, -30]), window([-40, -30], [-40, -40])];
const segments = [wall, ...panes].map(({ a, b }) => ({ a, b })) as Parameters<typeof clearPath>[2];

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) test(`${where}: four movement rules on a map: declared by a player, walked by the token`, async () => {
  const db = await stores(), s = await start(given, db.repos);
  try {
    await fourMoves(s);
    assert.deepEqual(s.problems(), [null, null, null, null, null]);
    const t = await table(s, { players: { Ada: { x: 10, y: 10 }, Ben: { x: 100, y: 10 }, Cleo: { x: 110, y: 10 } }, creatures: { Bo: { x: 4, y: 2 }, Shut: { x: -35, y: -35 } },
      structures: [wall, ...panes], triggers: [{ name: "Tripwire", shape: { kind: "rect", a: { x: 5, y: 60 }, b: { x: 25, y: 62 } }, once: false, steps: [{ do: "stop", target: null }] }] });
    const before = await t.spots();
    assert.deepEqual(before, { Ada: [10, 10], Ben: [100, 10], Cleo: [110, 10], Bo: [4, 2], Shut: [-35, -35] });

    // What a player is asked for, by its type: the action from a list, and a token or a spot. Who declares it is them.
    const mine = (await t.sight("Ada")).sight;
    assert.equal(mine.ruled, true);
    const [move, ...more] = mine.declares;
    assert.deepEqual([more.length, move.words, move.problem, move.asks.map((a: any) => [a.name, a.token, a.spot, a.options.map((x: any) => x.name)])],
      [0, "Movement declared", null, [["action", false, false, ["Move", "Evade", "Follow", "Pursue"]], ["target", true, true, []]]]);
    const act = (name: string) => ({ option: move.asks[0].options.find((x: any) => x.name === name).id }), at = (x: number, y: number) => ({ spot: { x, y } });
    const go = async (action: string, target: object, who = "Ada") => {
      await t.reset();
      const said = await t.declare(who, move.event, { action: act(action), target });
      assert.equal(said.status, 200, JSON.stringify(said.body));
      const now = await t.tokens(), path = now[who]!.walk!.path;
      for (const [i, p] of path.entries()) if (i) assert.ok(clearPath(path[i - 1]!, p, segments), "never through a wall");
      return { at: (await t.spots())[who], path, feet: Math.round(lengthOf(path) * 100) / 100, pace: now[who]!.walk!.feetPerSecond, log: (await t.log()).find((e) => e.type === "moved") };
    };
    const ids = Object.fromEntries(Object.entries(await t.tokens()).map(([n, x]) => [n, { token: x.id }]));

    const straight = await go("Move", at(12.5, 3.5));
    assert.deepEqual([straight.at, straight.path.length, straight.pace, straight.log.short], [[12.5, 3.5], 2, 5, undefined]);
    const round = await go("Move", at(26, 10));
    assert.ok(round.path.length > 2 && round.feet > 16 && round.feet < 30, "seen through the window, walked round it");
    assert.deepEqual([round.at, round.log.short], [[26, 10], undefined]);

    const evade = await go("Evade", ids.Bo!);
    assert.deepEqual([evade.feet, evade.log.short], [30, "limit"], "30 feet along the way round the wall, not 30 feet away");
    assert.ok(evade.path.length > 2);
    assert.equal((await t.log()).find((e) => e.type === "rule").words, "Ada: movement declared (Evade, Bo).");
    assert.deepEqual((await go("Follow", ids.Bo!)).at, [7, 6], "5 feet short of Bo");
    assert.deepEqual((await go("Pursue", ids.Bo!)).at, [4, 2]);

    // Farther than the rule lets it go; and somewhere there's no way into.
    const far = await go("Move", at(10, -40));
    assert.deepEqual([far.at, far.feet, far.log.short], [[10, -20], 30, "limit"]);
    await t.reset();
    await t.ok(`${t.r}/sight/tokens/${encodeURIComponent(ids.Ada!.token)}/put`, t.who.gm!, { to: { x: -20, y: -35 } });
    assert.equal((await t.declare("Ada", move.event, { action: act("Pursue"), target: ids.Shut! })).status, 200);
    const [nx, ny] = (await t.spots()).Ada!;
    assert.ok(nx > -28 && nx < -26.4 && Math.abs(ny + 35) < 1, `as near to the closed room as there's a way to: ${nx}, ${ny}`);
    assert.equal((await t.log())[0].short, "near");
    assert.deepEqual([(await t.declare("Ada", move.event, { action: act("Pursue"), target: ids.Shut! })).body.message], ["You can't get there"], "no nearer than this");

    // A trap on the way holds the walk; carrying on goes as far as the rule let it, no farther.
    await t.reset();
    await t.ok(`${t.r}/sight/tokens/${encodeURIComponent(ids.Ada!.token)}/put`, t.who.gm!, { to: { x: 10, y: 50 } });
    const held = await t.declare("Ada", move.event, { action: act("Move"), target: at(10, 90) });
    assert.equal(held.body.holds.length, 1, JSON.stringify(held.body.holds));
    assert.ok((await t.spots()).Ada![1] < 62.1);
    assert.equal((await t.declare("Ada", move.event, { action: act("Move"), target: at(10, 90) })).body.message, "Waiting for the GM.");
    await t.ok(`${t.r}/sight/holds/${held.body.holds[0].id}/settle`, t.who.gm!, { how: "carry-on", note: "" });
    assert.deepEqual((await t.spots()).Ada, [10, 80]);

    // Ben moves; Cleo follows Ben, so the rule that hears of it moves Cleo too: the system's rules asked, not Ben.
    await t.reset();
    assert.equal((await t.declare("Ben", move.event, { action: act("Move"), target: at(100, 30) })).status, 200);
    const after = await t.spots();
    assert.deepEqual(after.Ben, [100, 30]);
    assert.ok(Math.abs(Math.hypot(after.Cleo![0] - 100, after.Cleo![1] - 30) - 5) < 0.02, `Cleo ends 5 feet from Ben: ${after.Cleo}`);
    assert.deepEqual([after.Ada, after.Bo], [before.Ada, before.Bo]);

    // What's refused leaves everyone where they were.
    const still = await t.spots(), no = async (who: string, given: object, words: string) => { const r = await t.declare(who, move.event, given); assert.deepEqual([r.status, r.body.message], [422, words]); assert.deepEqual(await t.spots(), still); };
    await no("Ada", { mover: ids.Ben!, action: act("Move"), target: at(12, 12) }, "You can only do things as your own character.");
    await no("Ada", { action: act("Move"), target: at(30, 40) }, "You haven't seen that spot");
    await no("Ada", { action: act("Move") }, "Choose the target.");
    await no("Ada", { action: { option: "9" }, target: at(12, 12) }, "Choose the action.");
    await no("gm", { action: act("Move"), target: at(12, 12) }, "Act as a token to do something as it.");
    const plain = await t.call(`${t.r}/sight/tokens/${encodeURIComponent(ids.Ada!.token)}/move`, t.who.Ada!, { to: { x: 12, y: 12 } });
    assert.deepEqual([plain.status, plain.body.message], [422, "Choose what you do first."], "the system's rules are how it moves");

    // The GM, acting as a creature, declares for it.
    await t.reset();
    const bo = await t.declare("gm", move.event, { action: act("Pursue"), target: ids.Ada! }, `?acting=${encodeURIComponent(ids.Bo!.token)}`);
    assert.equal(bo.status, 200, JSON.stringify(bo.body));
    assert.deepEqual((await t.spots()).Bo, [10, 10]);
  } finally { await s.t.app.close(); await db.drop(); }
});

test("a declared event with nothing to do with movement: what it carries is asked for by its type, and Move is as it was", async () => {
  const s = await start();
  try {
    await s.draw(diagram([values("tone", "Tone", "low", "high"), entity("folk", "Folk", [event("sung", "a song", "singer:Folk, to:Folk, tone:Tone, verses:Number, title:Text, loud:Boolean", "declared"), event("heard", "a song was heard", "by:Folk"), handles("h", "Listen", "folk", "sung")], { stands: "all" }),
      entity("relic", "Relic", [plain("r1", "name", "Text"), event("raised", "a relic is raised", "relic:Relic", "declared")]),
      handler("on", "h", [["singer", "Folk"], ["to", "Folk"], ["tone", "Tone"], ["verses", "Number"], ["title", "Text"], ["loud", "Boolean"]]), publish("p", "folk", "heard", [["by", "Folk"]])], wired("on.triggered > p.when", "on.to > p.by", "on.loud > p.if")));
    assert.deepEqual(s.problems(), [null]);
    const t = await table(s, { players: { Ada: { x: 10, y: 10 } }, creatures: { Bo: { x: 20, y: 10 } } }), { sight } = await t.sight("Ada");
    assert.equal(sight.ruled, false);
    assert.deepEqual(sight.declares.map((d: any) => [d.words, d.problem]), [["A song", null], ["A relic is raised", "There's no relic to choose."]]);
    assert.deepEqual(sight.declares[0].asks.map((a: any) => [a.label, a.token, a.spot, a.type, a.options.map((x: any) => x.name)]),
      [["To", true, false, null, []], ["Tone", false, false, null, ["Low", "High"]], ["Verses", false, false, "int", []], ["Title", false, false, "text", []], ["Loud", false, false, null, ["Yes", "No"]]]);
    const tokens = await t.tokens(), before = await t.spots(), song = { to: { token: tokens.Bo!.id }, tone: { option: "low" }, verses: 3, title: "Home", loud: { option: "true" } };
    assert.equal((await t.declare("Ada", "sung", song)).status, 200);
    assert.deepEqual((await t.log()).slice(0, 2).map((x) => x.words), ["a song was heard.", "Ada: a song (Bo, Low, 3, Home, Yes)."]);
    assert.equal((await t.declare("Ada", "sung", { ...song, loud: { option: "false" } })).status, 200);
    assert.equal((await t.log())[0].words, "Ada: a song (Bo, Low, 3, Home, No).", "not loud: nobody heard");
    assert.equal((await t.declare("Ada", "sung", { ...song, verses: 1.5 })).status, 200);
    assert.equal((await t.log())[1].words, "Ada: a song (Bo, Low, 1.5, Home, Yes).", "a number needn't be whole");
    assert.equal((await t.declare("Ada", "heard", {})).body.message, "That isn't something you can do.", "only what the system marks");
    assert.deepEqual(await t.spots(), before);
    // Nothing in this system asks for a move, so walking is the platform's own, at its plain pace.
    const walked = await t.ok(`${t.r}/sight/tokens/${encodeURIComponent(tokens.Ada!.id)}/move`, t.who.Ada!, { to: { x: 10, y: 30 } });
    assert.deepEqual([walked.sight.at, walked.tokens.find((x: any) => x.name === "Ada").walk.feetPerSecond], [{ x: 10, y: 30 }, 5]);
  } finally { await s.t.app.close(); }
});

test("rules that move each other without end: refused in words, and nothing has moved", async () => {
  const s = await start();
  try {
    const position = [["cart", "Cart"], ["from", "Position"], ["to", "Position"]] as [string, string][];
    await s.draw(diagram([entity("cart", "Cart", [event("push", "a push", "cart:Cart, to:Position", "declared"), event("rolled", "a cart rolled", "cart:Cart, from:Position, to:Position", "moved"), handles("h1", "Push", "cart", "push"), handles("h2", "Roll back", "cart", "rolled")], { stands: "all" }),
      handler("on", "h1", [["cart", "Cart"], ["to", "Position"]]), askMove("go"), handler("back", "h2", position), askMove("again")],
      wired("on.triggered > go.when", "on.cart > go.thing", "on.to > go.to", "back.triggered > again.when", "back.cart > again.thing", "back.from > again.to")));
    assert.deepEqual(s.problems(), [null, null]);
    const t = await table(s, { players: { Ada: { x: 10, y: 10 } } }), before = [await t.spots(), (await t.log()).length];
    const r = await t.declare("Ada", "push", { to: { spot: { x: 30, y: 10 } } });
    assert.deepEqual([r.status, r.body.message], [422, "The rules set each other off without end, so nothing happened."]);
    assert.deepEqual([await t.spots(), (await t.log()).length], before);
  } finally { await s.t.app.close(); }
});

test("which tokens an entity is: only one can be players' characters", async () => {
  const s = await start();
  try {
    const draw = (stands: string) => s.t.call(`/systems/${s.sys.id}/diagram`, s.gm, { method: "PUT", json: { revision: s.sys.revision, diagram: diagram([entity("a", "Hero", [], { stands: "characters" }), entity("b", "Beast", [], { stands })]) } });
    assert.match((await draw("characters")).body.message, /Hero and Beast can't both be the same tokens on the map/);
    assert.equal((await draw("creatures")).status, 200);
  } finally { await s.t.app.close(); }
});
