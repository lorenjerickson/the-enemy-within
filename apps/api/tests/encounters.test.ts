/** Encounters: everyone plans, a round's six seconds pass, the order settles who has what two of them want, and what isn't finished is abandoned. */
import assert from "node:assert/strict";
import test from "node:test";
import { SightController } from "../src/f6b.sight.ts";
import { askMove, change, diagram, type Drawn, entity, event, field, grants, handler, handles, interrupts, number, out, placed, plain, read, requests, start, step, wired } from "./drawing.ts";
import { setUp } from "./helpers.ts";
import { table } from "./table.ts";

type S = Awaited<ReturnType<typeof start>>;
type T = Awaited<ReturnType<typeof table>>;
const is = (id: string) => ({ kind: "entity", id });
const get = (id: string, name: string, type: string, of: string, words: string, fld: string) => read(id, words, [name, type, { root: of, owner: of, field: fld }]);
const num = (id: string, owner: string, fld: string, way: "gain" | "lose" | "becomes", value: number) => change(id, { owner, field: fld, type: "Number", way, value });
const dice = (id: string, d: string) => step(id, "Constant", [out(id + ".value", "value", "Dice formula")], { dice: d });

/** One action: how long it lasts, whether it's its seconds or its end that count, and what else it has. */
const action = (id: string, name: string, seconds: number, when: "second" | "completes", ...more: any[]) =>
  entity(id, name, [plain(id + "s", "seconds"), ...more, event(id + "e", id + "ing", `${id}:${name}, by:Man`, when, id + "s")], { values: { [id + "s"]: seconds } });
const at = (id: string) => field(id + "t", "target", "Man", is("man"));

/** Initiative is a d1000 whoever has the character rolls. Red and Blue paint the same thing two ways; Brace has a roll in its second. */
const brawl = () => {
  const acts: [string, string][] = [["red", "Red"], ["blue", "Blue"], ["walk", "Walk"], ["strike", "Strike"], ["shove", "Shove"], ["brace", "Brace"], ["long", "Long"]];
  const cards: Drawn[] = [
    entity("man", "Man", [plain("hp", "health"), plain("paint", "paint"), ...acts.map(([k, n]) => grants("g" + k, k, n)), ...acts.map(([k, n]) => handles("h" + k, n, k, k + "e")),
      event("beg", "ready to fight", "who:Man", "encounter"), handles("hbeg", "Initiative", "man", "beg")], { stands: "all", values: { hp: 20, paint: 0 } }),
    action("red", "Red", 1, "completes", at("red")), action("blue", "Blue", 1, "completes", at("blue")), action("walk", "Walk", 2, "second", field("walkt", "to", "Position", { kind: "primitive", name: "Position" })),
    action("strike", "Strike", 3, "completes", at("strike")), action("shove", "Shove", 1, "second", at("shove")), action("brace", "Brace", 1, "second"), action("long", "Long", 5, "completes", at("long")),
    ...acts.map(([k, n]) => handler("on" + k, "h" + k, [[k, n], ["by", "Man"]])), handler("begin", "hbeg", [["who", "Man"]]),
    dice("d", "1d1000"), requests("ini", "Initiative"), placed("order"),
    ...["red", "blue", "strike", "shove", "long"].map((k) => get(k + "At", "target", "Man", k, acts.find((a) => a[0] === k)![1], k + "t")),
    num("isRed", "man", "paint", "becomes", 1), num("isBlue", "man", "paint", "becomes", 2), num("hurt", "man", "hp", "lose", 5), num("slain", "man", "hp", "lose", 9), interrupts("stop"),
    get("walkTo", "to", "Position", "walk", "Walk", "walkt"), number("ten", 10), askMove("go"),
    dice("bd", "1d1 + 2"), requests("bask", "Brace"), num("warm", "man", "hp", "gain", 1),
  ];
  return diagram(cards, wired("begin.triggered > ini.when", "begin.who > ini.who", "d.value > ini.roll", "ini.rolled > order.when", "ini.total > order.order", "begin.who > order.who",
    "onred.triggered > isRed.when", "onred.red > redAt.source", "redAt.target > isRed.target", "onblue.triggered > isBlue.when", "onblue.blue > blueAt.source", "blueAt.target > isBlue.target",
    "onstrike.triggered > hurt.when", "onstrike.strike > strikeAt.source", "strikeAt.target > hurt.target", "onlong.triggered > slain.when", "onlong.long > longAt.source", "longAt.target > slain.target",
    "onshove.triggered > stop.when", "onshove.shove > shoveAt.source", "shoveAt.target > stop.action",
    "onwalk.triggered > go.when", "onwalk.walk > walkTo.source", "onwalk.by > go.thing", "walkTo.to > go.to", "ten.value > go.most",
    "onbrace.triggered > bask.when", "onbrace.by > bask.who", "bd.value > bask.roll", "bask.rolled > warm.when", "onbrace.by > warm.target"));
};

const hands = (s: S, t: T) => {
  const second = (app = s.t.app) => async () => {
    const me = (await t.ok("/me", s.gm)).id, scope = await s.t.repos.scopes.prove(me, { worldId: t.w.split("/").at(-1), campaignId: t.campaign, runId: t.run } as never, "gm");
    return app.get(SightController).second(scope as never);
  };
  const as = (who: string, acting?: string) => (acting ? "?acting=" + encodeURIComponent(acting) : "");
  const self = {
    second,
    post: (path: string, who: string, acting?: string) => t.call(`${t.r}/sight/${path}${as(who, acting)}`, t.who[who]!, {}),
    must: async (path: string, who: string, acting?: string) => { const r = await self.post(path, who, acting); assert.ok(r.status < 300, `${path}: ${JSON.stringify(r.body)}`); return r.body; },
    look: async (who: string, acting?: string) => t.ok(`${t.r}/sight${as(who, acting)}`, t.who[who]!),
    plan: async (who: string, words: string, given: object = {}, acting?: string) => {
      const d = (await self.look(who, acting)).sight.declares.find((x: any) => x.words === words), r = await t.declare(who, d.event, given, as(who, acting));
      assert.ok(r.status < 300, JSON.stringify(r.body)); return r.body;
    },
    roll: async (who: string) => { for (const x of (await self.look(who)).rolls.filter((r: any) => r.yours)) await self.must(`rolls/${x.id}/roll`, who); },
    order: async () => (await self.look("gm")).encounter.who.map((w: any) => w.name) as string[],
    /** An encounter in which this one comes first, however often it takes to roll that. */
    begin: async (first: string, before: string) => {
      for (let i = 0; i < 60; i++) {
        await self.must("encounter/start", "gm");
        for (const who of Object.keys(t.who)) await self.roll(who);
        const o = await self.order(); if (o.indexOf(first) < o.indexOf(before)) return;
        await self.must("encounter/end", "gm");
      }
      assert.fail("never rolled that");
    },
    play: async (next = second()) => { await self.must("encounter/play-anyway", "gm"); for (let i = 0; i < 9; i++) if (!(await next())) return; },
    said: async () => (await t.log()).filter((e) => e.type === "value" || e.type === "thing").map((e) => `${e.name} ${e.what}: ${e.from} → ${e.to}`).reverse(),
    ends: async () => (await t.log()).filter((e) => e.type === "action" && e.how !== "started").map((e) => `${e.name} ${e.what} ${e.how} ${e.seconds}`).reverse(),
  };
  return self;
};
const refusedAs = (r: { status: number; body: any }, words: RegExp) => { assert.ok(r.status >= 400, "refused"); assert.match(JSON.stringify(r.body), words); };

test("players roll their place in the order, and whoever comes first has what two want in the same second: one value two ways, one spot; the other way round when the order is", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(brawl());
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 40, y: 0 } }, creatures: { Gil: { x: 20, y: 60 } } }), h = hands(s, t), id = await t.tokens(), gil = { target: { token: id.Gil!.id } };
    await h.must("encounter/start", "gm");
    refusedAs(await h.post("encounter/play-anyway", "gm"), /roll to make/);
    assert.deepEqual((await h.look("Ada")).rolls.map((r: any) => [r.name, r.label, r.yours]), [["Ada", "Initiative", true]], "each their own");
    await h.must("encounter/end", "gm");
    const last: Record<string, number> = {};
    for (const [first, then, paint] of [["Ada", "Ben", 1], ["Ben", "Ada", 2]] as const) {
      await t.reset(); await h.begin(first, then);
      const o = (await h.look("gm")).encounter.who.map((w: any) => w.order); assert.deepEqual(o, [...o].sort((a, b) => b - a));
      await h.plan("Ada", "Red", gil); await h.plan("Ben", "Blue", gil);
      await h.plan("Ada", "Walk", { to: { spot: { x: 20, y: 0 } } }); await h.plan("Ben", "Walk", { to: { spot: { x: 20, y: 0 } } });
      await h.play();
      const said = await h.said(); assert.match(said.at(-1)!, new RegExp(`^Gil Paint: \\d → ${paint}$`));
      last[first] = said.length;
      const spots = await t.spots();
      assert.deepEqual(spots[first], [20, 0], `${first} has the spot`);
      assert.ok(Math.abs(Math.abs(spots[then]![0] - 20) - 5) < 0.3, `${then} stops beside it: ${spots[then]}`);
      assert.ok((await t.log()).some((e) => JSON.stringify(e).includes(`${then} is too late: ${first} came first.`)), "and it says why");
      await h.must("encounter/end", "gm");
    }
    assert.equal(last.Ben! - last.Ada!, 1, "one change a time, not two");
  } finally { await s.t.app.close(); }
});

test("a round is six seconds: what isn't finished is abandoned with no completion, what never began is dropped, an interruption is followed by the next planned action", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(brawl());
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 5, y: 0 } } }), h = hands(s, t), id = await t.tokens(), on = (n: string) => ({ target: { token: id[n]!.id } });
    await h.begin("Ada", "Ben");
    refusedAs(await t.call(`${t.r}/sight/tokens/${encodeURIComponent(id.Ada!.id)}/move`, t.who.Ada!, { to: { x: 5, y: 9 } }), /planned/);
    await h.plan("Ada", "Strike", on("Ben")); const mine = await h.plan("Ada", "Long", on("Ben")); await h.plan("Ada", "Red", on("Ben"));
    assert.deepEqual(mine.encounter.plan.map((p: any) => [p.words, p.from, p.seconds, p.fits]), [["Strike", 0, 3, true], ["Long", 3, 5, false]], "told, not forbidden");
    assert.equal(mine.doing.length, 0, "nothing happens while everyone plans");
    await h.plan("Ben", "Strike", on("Ada")); const b = await h.plan("Ben", "Strike", on("Ada"));
    assert.deepEqual((await h.look("Ada")).encounter.who.find((w: any) => w.name === "Ben").planned, 0, "someone else's plan is theirs");
    await h.must(`plan/${b.encounter.plan[1].id}/remove`, "Ben");
    refusedAs(await h.post("encounter/play", "gm"), /ready/);
    await h.must("encounter/ready", "Ada"); await h.must("encounter/ready", "Ben");
    await h.must("encounter/play", "gm");
    refusedAs(await h.post("encounter/ready", "Ada"), /being played/);
    for (let i = 0; i < 9 && (await h.second()()); i++);
    assert.deepEqual(await h.said(), ["Ada Health: 20 → 15", "Ben Health: 20 → 15"].sort((a, b) => (a.startsWith("Ben") ? -1 : b.startsWith("Ben") ? 1 : 0)));
    assert.deepEqual(await h.ends(), ["Ada Strike completed 3", "Ben Strike completed 3", "Ada Long abandoned 3"]);
    const e = (await h.look("Ada")).encounter; assert.deepEqual([e.round, e.second, e.plan, e.who.map((w: any) => w.ready)], [2, null, [], [false, false]], "the next is planned afresh");
    assert.deepEqual((await t.log()).find((x) => x.type === "encounter" && x.how === "over").words, ["Ada's Red"]);

    await h.plan("Ada", "Strike", on("Ben")); await h.plan("Ada", "Red", on("Ben")); await h.plan("Ben", "Shove", on("Ada"));
    await h.play();
    assert.deepEqual((await h.ends()).slice(3), ["Ada Strike interrupted 1", "Ben Shove completed 1", "Ada Red completed 1"]);
    assert.deepEqual((await h.said()).slice(2), ["Ben Paint: 0 → 1"]);

    await h.must("encounter/end", "gm");
    assert.equal((await h.look("Ada")).encounter, null);
    await h.plan("Ada", "Walk", { to: { spot: { x: 0, y: 8 } } }); await h.second()(); await h.second()(); await h.second()();
    assert.deepEqual((await t.spots()).Ada, [0, 8], "and everyone moves freely again");
  } finally { await s.t.app.close(); }
});

test("everyone's in it wherever they are, a roll in a second holds up everyone, and a restart in the middle changes nothing", async () => {
  const s = await start(undefined, undefined, null);
  let again: Awaited<ReturnType<typeof setUp>> | undefined;
  try {
    await s.draw(brawl());
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 5, y: 0 }, Cy: { x: 30, y: 0 } } }), h = hands(s, t), id = await t.tokens();
    // Cy is on another level altogether.
    const place = (await t.ok(t.w + "/locations", s.gm, { fields: { name: "A cellar", description: "", parent: null } })).id, cellar = (await t.ok(t.w + "/levels", s.gm, { fields: { name: "Cellar", location: place }, place: null })).id;
    const me = (await t.ok("/me", s.gm)).id, scope = await s.t.repos.scopes.prove(me, { worldId: t.w.split("/").at(-1), campaignId: t.campaign, runId: t.run } as never, "gm"), { position } = await s.t.repos.runs.current(scope as never);
    await s.t.repos.runs.append(scope as never, { idempotencyKey: "down-the-stairs", expectedPosition: position, decide: () => ({ ok: true, events: [{ type: "TokenMoved", token: id.Cy!.id, name: "Cy", level: cellar, path: [{ x: 30, y: 0 }, { x: 0, y: 0 }], feetPerSecond: 0, by: me, put: true } as never] }) });
    await h.begin("Ada", "Ben");
    assert.deepEqual((await h.order()).sort(), ["Ada", "Ben", "Cy"]);
    refusedAs(await t.call(`${t.r}/sight/tokens/${encodeURIComponent(id.Cy!.id)}/move`, t.who.Cy!, { to: { x: 5, y: 9 } }), /planned/);
    await h.plan("Cy", "Walk", { to: { spot: { x: 0, y: 40 } } }); await h.plan("Ada", "Brace"); await h.plan("Ben", "Strike", { target: { token: id.Ada!.id } });
    await h.must("encounter/play-anyway", "gm");
    await h.second()(); assert.equal(await h.second()(), false, "it waits"); await h.second()();
    assert.deepEqual([(await h.look("gm")).encounter.second, (await h.look("gm")).encounter.waits], [1, true], "everyone waits for Ada's roll");
    again = await setUp([], undefined, s.t.repos as never, undefined, undefined, undefined, undefined, null);
    await h.roll("Ada");
    for (let i = 0; i < 9 && (await h.second(again.app)()); i++);
    assert.deepEqual(await h.said(), ["Ada Health: 20 → 21", "Ada Health: 21 → 16"]);
    assert.deepEqual((await h.ends()).sort(), ["Ada Brace completed 1", "Ben Strike completed 3", "Cy Walk completed 2"]);
    assert.equal((await h.look("gm")).encounter.round, 2);
    const cy = (await h.look("Cy")).tokens.find((x: any) => x.name === "Cy"); assert.deepEqual([cy.at.x, Math.round(cy.at.y)], [0, 20]);
  } finally { await s.t.app.close(); await again?.app.close(); }
});

test("robots, not people: an order from a battery and no dice, the GM's own planning for theirs", async () => {
  const s = await start(undefined, undefined, null);
  try {
    const bot = (robot: number, drone: number) => diagram([
      entity("unit", "Unit", [plain("bat", "battery"), plain("sig", "signal"), grants("g1", "up", "Tune up"), grants("g2", "down", "Tune down"), handles("h1", "Up", "up", "ue"), handles("h2", "Down", "down", "de"), event("on", "power on", "it:Unit", "encounter"), handles("h3", "Rank", "unit", "on")]),
      entity("robot", "Robot", [], { kindOf: "unit", stands: "characters", values: { bat: robot, sig: 0 } }), entity("drone", "Drone", [], { kindOf: "unit", stands: "creatures", values: { bat: drone, sig: 0 } }),
      ...([["up", "Tune up", "ue"], ["down", "Tune down", "de"]] as const).map(([k, n, e]) => entity(k, n, [plain(k + "s", "seconds"), field(k + "t", "mast", "Unit", is("unit")), event(e, k + " done", `${k}:${n}, by:Unit`, "completes", k + "s")], { values: { [k + "s"]: 2 } })),
      handler("a", "h1", [["up", "Tune up"], ["by", "Unit"]]), get("am", "mast", "Unit", "up", "Tune up", "upt"), num("a1", "unit", "sig", "becomes", 7),
      handler("b", "h2", [["down", "Tune down"], ["by", "Unit"]]), get("bm", "mast", "Unit", "down", "Tune down", "downt"), num("b1", "unit", "sig", "becomes", 3),
      handler("c", "h3", [["it", "Unit"]]), get("cb", "battery", "Number", "unit", "Unit", "bat"), placed("rank"),
    ], wired("a.triggered > a1.when", "a.up > am.source", "am.mast > a1.target", "b.triggered > b1.when", "b.down > bm.source", "bm.mast > b1.target", "c.triggered > rank.when", "c.it > rank.who", "c.it > cb.source", "cb.battery > rank.order"));
    await s.draw(bot(5, 9));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 } }, creatures: { Hum: { x: 9, y: 0 } } }), h = hands(s, t), id = await t.tokens(), mast = { mast: { token: id.Ada!.id } };
    await h.must("encounter/start", "gm");
    assert.deepEqual((await h.look("gm")).encounter.who.map((w: any) => [w.name, w.order]), [["Hum", 9], ["Ada", 5]]);
    await h.plan("Ada", "Tune up", mast); await h.plan("gm", "Tune down", mast, id.Hum!.id); await h.must("encounter/ready", "gm", id.Hum!.id); await h.must("encounter/ready", "Ada");
    await h.must("encounter/play", "gm"); for (let i = 0; i < 9 && (await h.second()()); i++);
    assert.deepEqual(await h.said(), ["Ada Signal: 0 → 3"]);
  } finally { await s.t.app.close(); }
});
