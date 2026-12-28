/** An action's "completes" event: once, in the last of its seconds, after that second's own event; never when a rule interrupted it. */
import assert from "node:assert/strict";
import test from "node:test";
import { SightController } from "../src/f6b.sight.ts";
import { change, diagram, type Drawn, entity, event, field, grants, handler, handles, holds, interrupts, listOf, mapOf, out, plain, read, requests, start, step, values as valuesOf, wired } from "./drawing.ts";
import { setUp } from "./helpers.ts";
import { table } from "./table.ts";

type S = Awaited<ReturnType<typeof start>>;
type T = Awaited<ReturnType<typeof table>>;
const is = (id: string) => ({ kind: "entity", id });
const get = (id: string, name: string, type: string, of: string, words: string, fld: string) => read(id, words, [name, type, { root: of, owner: of, field: fld }]);
const secondOf = (s: S, t: T, app = s.t.app) => async () => {
  const me = (await t.ok("/me", s.gm)).id, scope = await s.t.repos.scopes.prove(me, { worldId: t.w.split("/").at(-1), campaignId: t.campaign, runId: t.run } as never, "gm");
  return app.get(SightController).second(scope as never);
};
const said = async (t: T) => (await t.log()).filter((e) => e.type === "thing" || e.type === "value").map((e) => `${e.name} ${e.what}: ${e.from} → ${e.to}`).reverse();
const ends = async (t: T) => (await t.log()).filter((e) => e.type === "action" && e.how !== "started").map((e) => `${e.name} ${e.what} ${e.how} ${e.seconds}`).reverse();
const does = async (t: T, who: string, words: string, given: object = {}) => { const d = (await t.sight(who)).sight.declares.find((x: any) => x.words === words); assert.equal((await t.declare(who, d.event, given)).status, 200); };
const num = (id: string, owner: string, fld: string, way: "gain" | "lose", value: number) => change(id, { owner, field: fld, type: "Number", way, value });

/** Strike: 3 seconds, and only a "completes" event. Shove: 1 second, and ends whatever its target is doing. */
const fight = (more: Drawn[] = [], ...wires: string[]) => diagram([
  entity("man", "Man", [plain("hp", "health"), grants("g1", "strike", "Strike"), grants("g2", "shove", "Shove"), handles("hS", "Strike", "strike", "es"), handles("hV", "Shove", "shove", "ev")], { stands: "all", values: { hp: 20 } }),
  entity("strike", "Strike", [plain("s1", "seconds"), field("s2", "target", "Man", is("man")), event("es", "struck", "strike:Strike, by:Man", "completes", "s1")], { values: { s1: 3 } }),
  entity("shove", "Shove", [plain("v1", "seconds"), field("v2", "target", "Man", is("man")), event("ev", "shoving", "shove:Shove, by:Man", "second", "v1")], { values: { v1: 1 } }),
  handler("st", "hS", [["strike", "Strike"], ["by", "Man"]]), get("tt", "target", "Man", "strike", "Strike", "s2"), num("hurt", "man", "hp", "lose", 5),
  handler("sh", "hV", [["shove", "Shove"], ["by", "Man"]]), get("vt", "target", "Man", "shove", "Shove", "v2"), interrupts("stop"), ...more,
], wired("st.strike > tt.source", "tt.target > hurt.target", "sh.triggered > stop.when", "sh.shove > vt.source", "vt.target > stop.action", ...(wires.length ? wires : ["st.triggered > hurt.when"])));

test("a 3-second attack resolves once, at the end; one interrupted in its second second never does; a restart in the middle changes nothing", async () => {
  const s = await start(undefined, undefined, null);
  let again: Awaited<ReturnType<typeof setUp>> | undefined;
  try {
    await s.draw(fight());
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 5, y: 0 } } }), second = secondOf(s, t), id = (await t.tokens()), at = (n: string) => ({ target: { token: id[n]!.id } });
    await does(t, "Ada", "Strike", at("Ben"));
    await second(); await second();
    assert.deepEqual([await said(t), (await t.sight("Ada")).doing.map((d: any) => [d.second, d.seconds])], [[], [[2, 3]]], "its seconds count, and nothing has happened");
    again = await setUp([], undefined, s.t.repos as never, undefined, undefined, undefined, undefined, null);
    const later = secondOf(s, t, again.app);
    await later();
    assert.deepEqual(await said(t), ["Ben Health: 20 → 15"]);
    assert.deepEqual(await ends(t), [], "in its last second, not after it");
    await later(); await later();
    assert.deepEqual([await said(t), await ends(t)], [["Ben Health: 20 → 15"], ["Ada Strike completed 3"]], "once");

    await does(t, "Ada", "Strike", at("Ben")); await later();
    await does(t, "Ben", "Shove", at("Ada")); await later(); await later(); await later();
    assert.deepEqual([await said(t), await ends(t)], [["Ben Health: 20 → 15"], ["Ada Strike completed 3", "Ada Strike interrupted 2", "Ben Shove completed 1"]]);
  } finally { await s.t.app.close(); await again?.app.close(); }
});

test("a roll requested when it completes: asked for in that second, and what it leads to happens once", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(fight([step("d", "Constant", [out("d.value", "value", "Dice formula")], { dice: "1d1 + 2" }), requests("ask", "Damage")], "st.triggered > ask.when", "st.by > ask.who", "d.value > ask.roll", "ask.rolled > hurt.when", "ask.total > hurt.value"));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 5, y: 0 } } }), second = secondOf(s, t);
    await does(t, "Ada", "Strike", { target: { token: (await t.tokens()).Ben!.id } });
    await second(); await second(); assert.equal((await t.sight("Ada")).rolls.length, 0);
    await second(); await second();
    const [r] = (await t.sight("Ada")).rolls;
    assert.deepEqual([r.label, await said(t), await ends(t)], ["Damage", [], []], "it isn't over while its roll is out");
    assert.equal((await s.t.call(`${t.r}/sight/rolls/${r.id}/roll`, await s.t.token("email|Ada", "ada@example.test"), { method: "POST", json: {} })).status, 200);
    await second(); await second();
    assert.deepEqual([await said(t), await ends(t)], [["Ben Health: 20 → 17"], ["Ada Strike completed 3"]]);
  } finally { await s.t.app.close(); }
});

test("a 2-second Equip moves the item once, when it completes", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(diagram([
      valuesOf("sl", "Slot", "left", "right"), entity("item", "Item", [field("i1", "slot", "Slot", { kind: "enum", id: "sl" })]), entity("axe", "Axe", [], { kindOf: "item", values: { i1: "slleft" } }),
      entity("equip", "Equip", [plain("q1", "seconds"), field("q2", "item", "Item", is("item")), field("q3", "slot", "Slot", { kind: "enum", id: "sl" }), event("eq", "equipped", "equip:Equip, by:Hero", "completes", "q1")], { values: { q1: 2 } }),
      entity("hero", "Hero", [mapOf("eqp", "hands", ["sl", "Slot"], ["item", "Item"], { match: "i1" }), listOf("pk", "pack", "item", "Item"), grants("g1", "equip", "Equip"), handles("hE", "Equip", "equip", "eq")], { stands: "all", values: { "pk/1": "axe" } }),
      handler("on", "hE", [["equip", "Equip"], ["by", "Hero"]]), get("it", "item", "Item", "equip", "Equip", "q2"), get("sw", "slot", "Slot", "equip", "Equip", "q3"),
      holds("put", { owner: "hero", field: "eqp", type: "Map of Slot to Item", way: "becomes" }, "Item", "Slot"), holds("take", { owner: "hero", field: "pk", type: "List of Item", way: "lose" }, "Item"),
    ], wired("on.equip > it.source", "on.equip > sw.source", "on.triggered > put.when", "on.by > put.target", "it.item > put.value", "sw.slot > put.for", "put.changed > take.when", "on.by > take.target", "it.item > take.value")));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 } } }), second = secondOf(s, t);
    const pick = async (slot: string) => { const [e] = (await t.sight("Ada")).sight.declares, o = (n: string, w: string) => ({ option: e.asks.find((a: any) => a.name === n).options.find((x: any) => x.name === w).id }); await does(t, "Ada", "Equip", { item: o("item", "Axe · Pack"), slot: o("slot", slot) }); };
    await pick("Right"); for (let i = 0; i < 3; i++) await second();
    assert.deepEqual([await said(t), await ends(t)], [[], ["Ada Equip completed 2"]], "refused: nothing of it happens, and the action isn't interrupted");
    assert.equal(JSON.stringify(await t.log()).match(/so it doesn't go there/g)?.length, 1);
    await pick("Left"); await second(); assert.deepEqual(await said(t), []);
    for (let i = 0; i < 3; i++) await second();
    assert.deepEqual(await said(t), ["Ada Hands · Left: nothing → Axe", "Ada Pack: Axe → nothing"]);
  } finally { await s.t.app.close(); }
});

test("in another model: an action with both events, and one whose last second's own rule ends it", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(diagram([
      entity("pot", "Pot", [plain("w", "warmth"), plain("b", "boiled"), grants("g1", "heat", "Heat"), grants("g2", "burn", "Burn"), handles("h1", "Warm", "heat", "e1"), handles("h2", "Boil", "heat", "e2"), handles("h3", "Smoke", "burn", "e3"), handles("h4", "Char", "burn", "e4")], { stands: "all", values: { w: 0, b: 0 } }),
      entity("heat", "Heat", [plain("t1", "seconds"), event("e1", "warming", "pot:Pot", "second", "t1"), event("e2", "boils", "pot:Pot, heat:Heat", "completes", "t1")], { values: { t1: 2 } }),
      entity("burn", "Burn", [plain("t2", "seconds"), event("e3", "smoking", "pot:Pot", "second", "t2"), event("e4", "chars", "pot:Pot", "completes", "t2")], { values: { t2: 1 } }),
      handler("a", "h1", [["pot", "Pot"]]), num("warm", "pot", "w", "gain", 10), handler("b", "h2", [["pot", "Pot"], ["heat", "Heat"]]), num("boil", "pot", "b", "gain", 1),
      handler("c", "h3", [["pot", "Pot"]]), interrupts("off"), handler("d", "h4", [["pot", "Pot"]]), num("char", "pot", "b", "gain", 100),
    ], wired("a.triggered > warm.when", "a.pot > warm.target", "b.triggered > boil.when", "b.pot > boil.target", "c.triggered > off.when", "c.pot > off.action", "d.triggered > char.when", "d.pot > char.target")));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Kettle: { x: 0, y: 0 } } }), second = secondOf(s, t);
    await does(t, "Kettle", "Heat"); for (let i = 0; i < 4; i++) await second();
    await does(t, "Kettle", "Burn"); for (let i = 0; i < 3; i++) await second();
    assert.deepEqual(await said(t), ["Kettle Warmth: 0 → 10", "Kettle Warmth: 10 → 20", "Kettle Boiled: 0 → 1"], "the second's own first, then that it completes");
    assert.deepEqual(await ends(t), ["Kettle Heat completed 2", "Kettle Burn interrupted 1"]);
  } finally { await s.t.app.close(); }
});

test("a roll its last second asked for comes first: it completes once that's in, or dropped", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(diagram([
      entity("pot", "Pot", [plain("w", "warmth"), plain("b", "boiled"), grants("g1", "heat", "Heat"), handles("h1", "Warm", "heat", "e1"), handles("h2", "Boil", "heat", "e2")], { stands: "all", values: { w: 0, b: 0 } }),
      entity("heat", "Heat", [plain("t1", "seconds"), event("e1", "warming", "pot:Pot", "second", "t1"), event("e2", "boils", "pot:Pot", "completes", "t1")], { values: { t1: 1 } }),
      handler("a", "h1", [["pot", "Pot"]]), step("d", "Constant", [out("d.value", "value", "Dice formula")], { dice: "1d1" }), requests("ask", "Fire"), num("warm", "pot", "w", "gain", 10),
      handler("b", "h2", [["pot", "Pot"]]), num("boil", "pot", "b", "gain", 1),
    ], wired("a.triggered > ask.when", "a.pot > ask.who", "d.value > ask.roll", "ask.rolled > warm.when", "a.pot > warm.target", "ask.total > warm.value", "b.triggered > boil.when", "b.pot > boil.target")));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Kettle: { x: 0, y: 0 } } }), second = secondOf(s, t);
    for (const [how, after] of [["roll", ["Kettle Warmth: 0 → 1", "Kettle Boiled: 0 → 1"]], ["drop", ["Kettle Warmth: 0 → 1", "Kettle Boiled: 0 → 1", "Kettle Boiled: 1 → 2"]]] as const) {
      const before = await said(t);
      await does(t, "Kettle", "Heat"); await second(); await second();
      assert.deepEqual(await said(t), before, "it waits");
      const [r] = (await t.sight("Kettle")).rolls;
      assert.equal((await s.t.call(`${t.r}/sight/rolls/${r.id}/${how}`, s.gm, { method: "POST", json: {} })).status, 200);
      await second(); await second(); await second();
      assert.deepEqual(await said(t), after);
    }
    assert.deepEqual(await ends(t), ["Kettle Heat completed 1", "Kettle Heat completed 1"]);
  } finally { await s.t.app.close(); }
});
