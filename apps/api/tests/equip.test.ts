/** What people have, moved by the rules: from a list into a slot and back, only where it goes, and heard of when what's in use changes. */
import assert from "node:assert/strict";
import test from "node:test";
import { SightController } from "../src/f6b.sight.ts";
import { change, diagram, type Drawn, entity, event, field, grants, handler, handles, holds, inp, listOf, mapOf, out, plain, read, requests, start, step, values as valuesOf, wired } from "./drawing.ts";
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
const said = async (t: T) => (await t.log()).filter((e) => e.type === "thing" || e.type === "value").map((e) => `${e.what}: ${e.from} → ${e.to}`).reverse();
const lookUp = (id: string, map: string, key: string, of: string) => step(id, "Look up", [inp(id + ".in", "in", map), inp(id + ".for", "for", key), out(id + ".value", "value", of)]);

const heroes = (seconds: number, more: Drawn[] = [], ...wires: string[]) => diagram([
  valuesOf("sl", "Slot", "left", "right"),
  entity("item", "Item", [field("i1", "slot", "Slot", { kind: "enum", id: "sl" }), event("up", "readied", "item:Item, who:Hero", "used"), event("down", "put away", "item:Item, who:Hero", "unused"), handles("hU", "Ready", "item", "up"), handles("hD", "Stow", "item", "down")]),
  entity("axe", "Axe", [grants("gx", "hit", "Hit")], { kindOf: "item", values: { i1: "slleft" } }), entity("club", "Club", [], { kindOf: "item", values: { i1: "slleft" } }),
  entity("hit", "Hit", [plain("t1", "seconds"), event("eh", "hitting", "hit:Hit, by:Hero", "second", "t1")], { values: { t1: 2 } }),
  entity("equip", "Equip", [plain("q1", "seconds"), field("q2", "item", "Item", is("item")), field("q3", "slot", "Slot", { kind: "enum", id: "sl" }), event("eq", "equipping", "equip:Equip, by:Hero", "second", "q1")], { values: { q1: seconds } }),
  entity("hero", "Hero", [plain("hp", "health"), plain("ready", "ready"), { ...mapOf("eqp", "hands", ["sl", "Slot"], ["item", "Item"], { match: "i1" }), inUse: true } as never, field("bg", "bag", "Bag", is("bag")), grants("g1", "equip", "Equip"), handles("hE", "Equip", "equip", "eq")], { stands: "all", values: { hp: 20, ready: 0, bg: "bag" } }), entity("bag", "Bag", [listOf("pk", "pack", "item", "Item")], { values: { "pk/1": "axe", "pk/2": "club" } }), get("bgo", "bag", "Bag", "hero", "Hero", "bg"),
  handler("on", "hE", [["equip", "Equip"], ["by", "Hero"]]), get("it", "item", "Item", "equip", "Equip", "q2"), get("sw", "slot", "Slot", "equip", "Equip", "q3"), get("hd", "hands", "Map of Slot to Item", "hero", "Hero", "eqp"), lookUp("old", "Map of Slot to Item", "Slot", "Item"),
  holds("back", { owner: "bag", field: "pk", type: "List of Item", way: "gain" }, "Item"), holds("put", { owner: "hero", field: "eqp", type: "Map of Slot to Item", way: "becomes" }, "Item", "Slot"), holds("take", { owner: "bag", field: "pk", type: "List of Item", way: "lose" }, "Item"),
  handler("rd", "hU", [["item", "Item"], ["who", "Hero"]]), change("more", { owner: "hero", field: "ready", type: "Number", way: "gain", value: 1 }), handler("st", "hD", [["item", "Item"], ["who", "Hero"]]), change("less", { owner: "hero", field: "ready", type: "Number", way: "lose", value: 1 }), ...more,
], wired("on.equip > it.source", "on.equip > sw.source", "on.by > hd.source", "hd.hands > old.in", "sw.slot > old.for", "on.triggered > back.when", "on.by > bgo.source", "bgo.bag > back.target", "old.value > back.value",
  "on.triggered > put.when", "on.by > put.target", "it.item > put.value", "sw.slot > put.for", "put.changed > take.when", "bgo.bag > take.target", "it.item > take.value", "rd.triggered > more.when", "rd.who > more.target", "st.triggered > less.when", "st.who > less.target", ...wires));

test("an item goes from a pack into a slot, its action comes with it, what was there goes back, and a slot it doesn't go in is refused", async () => {
  const s = await start(undefined, undefined, null);
  let again: Awaited<ReturnType<typeof setUp>> | undefined;
  try {
    await s.draw(heroes(2));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 } } }), second = secondOf(s, t), can = async () => (await t.sight("Ada")).sight.declares as any[];
    assert.deepEqual((await can()).map((d) => d.words), ["Equip"], "what's in the pack isn't in use");
    const pick = async (item: string, slot: string) => { const [e] = await can(), o = (n: string, w: string) => ({ option: e.asks.find((a: any) => a.name === n).options.find((x: any) => x.name === w)?.id }); return t.declare("Ada", e.event, { item: o("item", item), slot: o("slot", slot) }); };
    assert.deepEqual((await can())[0].asks.map((a: any) => a.options.map((x: any) => x.name)), [["Axe · Bag, Pack", "Club · Bag, Pack"], ["Left", "Right"]]);

    assert.equal((await pick("Axe · Bag, Pack", "Right")).status, 200);
    await second();
    assert.deepEqual([await said(t), (await t.sight("Ada")).doing.length], [[], 1], "none of it happened, and the action goes on: only a rule ends it early");
    await second(); await second();
    assert.equal((await t.log()).find((e) => e.type === "action").how, "completed");
    assert.match(JSON.stringify(await t.log()), /under right has slot left, so it doesn't go there/);

    assert.equal((await pick("Axe · Bag, Pack", "Left")).status, 200);
    await second();
    assert.deepEqual(await said(t), ["Hands · Left: nothing → Axe", "Bag: Pack: Axe, Club → Club", "Ready: 0 → 1"]);
    // It isn't in the pack any more, and the action still knows it: its other second is the same again, and nothing's left to change.
    await second(); await second();
    assert.equal((await t.log()).find((e) => e.type === "action").how, "completed");
    assert.deepEqual((await can()).map((d) => d.words), ["Equip", "Hit"], "in use, so it grants its action");
  } finally { await s.t.app.close(); await again?.app.close(); }
});

test("a swap: what was in use is heard of as put away; an answer waited for finds it where it is now, after a restart too", async () => {
  const s = await start(undefined, undefined, null);
  let again: Awaited<ReturnType<typeof setUp>> | undefined;
  try {
    const dice = step("d", "Constant", [out("d.value", "value", "Dice formula")], { dice: "1d1 + 2" });
    await s.draw(heroes(1, [dice, requests("save", "Fumble"), change("hurt", { owner: "hero", field: "hp", type: "Number", way: "lose", value: 0 })], "st.triggered > save.when", "st.who > save.who", "d.value > save.roll", "save.rolled > hurt.when", "st.who > hurt.target", "save.total > hurt.value"));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 } } }), second = secondOf(s, t);
    const equip = async (name: string) => { const [e] = (await t.sight("Ada")).sight.declares, o = (n: string, w: RegExp) => ({ option: e.asks.find((a: any) => a.name === n).options.find((x: any) => w.test(x.name)).id }); assert.equal((await t.declare("Ada", e.event, { item: o("item", new RegExp(name)), slot: o("slot", /Left/) })).status, 200); };
    await equip("Axe"); await second(); await second();
    await equip("Club"); await second();
    assert.deepEqual((await said(t)).slice(3), ["Bag: Pack: Club → Club, Axe", "Hands · Left: Axe → Club", "Bag: Pack: Club, Axe → Axe", "Ready: 1 → 2"], "only what follows from putting it away waits");
    again = await setUp([], undefined, s.t.repos as never, undefined, undefined, undefined, undefined, null);
    const ada = await again.token("email|Ada", "ada@example.test"), r = ((await again.call(t.r + "/sight", ada)).body as any).rolls[0];
    assert.equal(r.label, "Fumble");
    assert.equal((await again.call(`${t.r}/sight/rolls/${r.id}/roll`, ada, { method: "POST", json: {} })).status, 200);
    assert.deepEqual((await said(t)).slice(7), ["Ready: 2 → 1", "Health: 20 → 17"]);
  } finally { await s.t.app.close(); await again?.app.close(); }
});

test("in another model: a field that holds one thing, someone on the map in it, and nothing again", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(diagram([
      entity("bird", "Bird", [plain("n", "songs"), field("f", "friend", "Bird", is("bird")), event("m", "meets", "bird:Bird, other:Bird", "declared"), event("p", "parts", "bird:Bird", "declared"), handles("h1", "Meet", "bird", "m"), handles("h2", "Part", "bird", "p")], { stands: "all", values: { n: 0 } }),
      handler("a", "h1", [["bird", "Bird"], ["other", "Bird"]]), holds("like", { owner: "bird", field: "f", type: "Bird", way: "becomes" }, "Bird"),
      handler("b", "h2", [["bird", "Bird"]]), get("fr", "friend", "Bird", "bird", "Bird", "f"), change("sing", { owner: "bird", field: "n", type: "Number", way: "gain", value: 1 }), holds("leave", { owner: "bird", field: "f", type: "Bird", way: "nothing" }, "Bird"),
    ], wired("a.triggered > like.when", "a.bird > like.target", "a.other > like.value", "b.triggered > sing.when", "b.bird > fr.source", "fr.friend > sing.target", "sing.changed > leave.when", "b.bird > leave.target")));
    assert.deepEqual(s.problems().filter(Boolean), []);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 5, y: 0 } } }), ben = (await t.tokens()).Ben!.id;
    const does = async (w: string, given: object) => { const d = (await t.sight("Ada")).sight.declares.find((x: any) => x.words === w); assert.equal((await t.declare("Ada", d.event, given)).status, 200); };
    await does("Meets", { other: { token: ben } }); await does("Parts", {});
    assert.deepEqual(await said(t), ["Friend: nothing → Ben", "Songs: 0 → 1", "Friend: Ben → nothing"]);
    assert.equal((await t.log()).filter((e) => e.type === "value")[0].name, "Ben", "the friend it held is Ben on the map, as he is now");
  } finally { await s.t.app.close(); }
});
