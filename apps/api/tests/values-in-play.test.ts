/**
 * Values that are kept in play: what an entity starts with is in the model, what a rule changes is in the run's log, and
 * a thing in use grants its actions to whoever has it. Once with creatures and bows, once with something else entirely.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { SightController } from "../src/f6b.sight.ts";
import { askMove, asks, change, type Drawn, diagram, entity, event, field, grants, handler, handles, inp, mapOf, n, onlyIf, out, plain, publish, read, type Row, start, step, values, wired } from "./drawing.ts";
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
const changes = async (t: T) => (await t.log()).filter((e) => e.type === "value").map((e) => `${e.name} ${e.what} ${e.from} ${e.to}`).reverse();

test("speeds from a map, health that's lost and stays lost, and a bow's action for whoever has it equipped", async () => {
  const s = await start(undefined, undefined, null);
  let again: Awaited<ReturnType<typeof setUp>> | undefined;
  try {
    const model = (more: { bow?: object; creature?: object } = {}): Drawn[] => [
      values("mt", "Movement Type", "walk", "swim"), values("sl", "Slot", "hand", "back"),
      entity("movement", "Movement", [field("sp", "speeds", "Map of Movement Type to Number", { kind: "map", key: "mt", value: { kind: "primitive", name: "Number" } })], { values: { "sp/mtwalk": 10 } }),
      entity("item", "Item", [field("is", "slot", "Slot", { kind: "enum", id: "sl" })]),
      entity("bow", "Bow", [plain("ar", "arrows"), grants("gb", "shot", "Long shot")], { kindOf: "item", values: { is: "slhand", ar: 5 }, ...more.bow }),
      entity("creature", "Creature", [field("mv", "movement", "Movement", is("movement")), plain("hp", "health"), { ...mapOf("eq", "equipment", ["sl", "Slot"], ["item", "Item"], { match: "is" }), inUse: true }, field("bp", "backpack", "Pack", is("pack")),
        grants("gm", "move", "Move"), handles("r-move", "Move", "move", "e-move"), handles("r-shot", "Shoot", "shot", "e-shot"), event("low", "is hurting", "who:Creature"), handles("r-low", "Watch", "creature", "low")],
      { stands: "creatures", values: { mv: "movement", hp: 10, bp: "full" }, ...more.creature }),
      entity("character", "Character", [], { kindOf: "creature", stands: "characters", values: { "eq/slhand": "bow", bp: "pack" } }), entity("pack", "Pack", [field("pi", "inside", "Item", is("item"))]), entity("full", "Full pack", [], { kindOf: "pack", values: { pi: "bow" } }),
      entity("move", "Move", [plain("m1", "max seconds"), field("m2", "to", "Position", { kind: "primitive", name: "Position" }), event("e-move", "moving", "action:Move, mover:Creature", "second", "m1")], { values: { m1: 4 } }),
      entity("shot", "Long shot", [plain("s1", "seconds"), field("s2", "target", "Creature", is("creature")), event("e-shot", "shooting", "shot:Long shot, by:Creature", "second", "s1")], { values: { s1: 2 } })];
    // What can't be there isn't saved, and says why.
    const refused = async (d: object) => { const r = await s.t.call(`/systems/${s.sys.id}/diagram`, s.gm, { method: "PUT", json: { diagram: d, revision: s.sys.revision } }); assert.ok(r.status >= 400); return JSON.stringify(r.body); };
    assert.match(await refused(diagram(model({ bow: { values: { is: "slback" } } }))), /Character's equipment starts with a Bow under hand, but its slot starts as back/);
    assert.match(await refused(diagram([entity("a", "Box", [field("a1", "inside", "Box", is("a"))], { values: { a1: "a" } })])), /Box can't start with something that starts with a Box/);
    assert.match(await refused(diagram([entity("a", "Box", [{ ...plain("a1", "size"), inUse: true }])])), /Box's size doesn't hold anything that can be equipped/);

    await s.draw(diagram(model()));
    const list = s.sys.enums.find((e: any) => e.name === "Movement Type").id;
    const can = await s.make("condition", "Can move", [{ id: "who", name: "who", type: "creature" }], [n("m", "read", [{ from: "inputs", port: "who" }], { path: ["movement", "speeds"] }), n("e", "enum", [], { list }), n("k", "select", [{ from: "e" }], { pick: "walk" }),
      n("l", "lookup", [{ from: "m" }, { from: "k" }]), n("c", "compare", [{ from: "l" }, { value: 0 }], { op: ">" }), n("result", "result", [{ from: "c" }])]);
    const steps: Drawn[] = [
      handler("mH", "r-move", [["action", "Move"], ["mover", "Creature"]]), asks("can", can), get("mM", "movement", "Movement", "creature", "Creature", "mv"), get("mS", "speeds", "Map of Movement Type to Number", "movement", "Movement", "sp"),
      step("all", "Enum", [out("all.values", "values", "Every value of Movement Type")], { enum: "mt" }), step("walk", "Select", [inp("walk.enum", "enum", "Every value of Movement Type"), out("walk.value", "value", "Movement Type")], { pick: "mtwalk" }),
      step("speed", "Look up", [inp("speed.in", "in", "Map of Movement Type to Number"), inp("speed.for", "for", "Movement Type"), out("speed.value", "value", "Number")]), get("mTo", "to", "Position", "move", "Move", "m2"), askMove("go"),
      // A shot takes three from its target. That rule reads what it left, and says so to another when it's little.
      handler("sH", "r-shot", [["shot", "Long shot"], ["by", "Creature"]]), get("sT", "target", "Creature", "shot", "Long shot", "s2"), change("hurt", { owner: "creature", field: "hp", type: "Number", way: "lose", value: 3 }), get("sH2", "health", "Number", "creature", "Creature", "hp"),
      step("few", "Less than", [inp("few.first", "first", "Number"), inp("few.second", "second", "Number"), out("few.result", "result", "Boolean"), out("few.a", "first", "Number"), out("few.b", "second", "Number")]), step("five", "Constant", [out("five.value", "value", "Number")], { number: 5 }), onlyIf("then"),
      publish("tell", "creature", "low", [["who", "Creature"]]), handler("lH", "r-low", [["who", "Creature"]]), step("still", "Interrupt Action", [inp("still.when", "when", "Signal"), inp("still.if", "if", "Boolean"), inp("still.action", "action", "Any"), out("still.interrupted", "interrupted", "Signal")])];
    await s.draw(diagram([...model(), ...steps], wired("mH.triggered > go.when", "mH.mover > can.who", "can.result > go.if", "mH.mover > go.thing", "mH.action > mTo.source", "mTo.to > go.to", "mH.mover > mM.source", "mM.movement > mS.source", "mS.speeds > speed.in", "all.values > walk.enum", "walk.value > speed.for", "speed.value > go.most",
      "sH.triggered > hurt.when", "sH.shot > sT.source", "sT.target > hurt.target", "sT.target > sH2.source", "sH2.health > few.first", "five.value > few.second", "few.result > then.if", "hurt.changed > then.when", "then.yes > tell.when", "sT.target > tell.who",
      "lH.triggered > still.when", "lH.who > still.action")));
    assert.deepEqual(s.problems(), [null, null, null]);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 30, y: 0 } }, creatures: { Bo: { x: 0, y: 30 } } }), second = secondOf(s, t);
    const ids = Object.fromEntries(Object.entries(await t.tokens()).map(([k, x]) => [k, x.id])), at = (k: string) => ({ target: { token: ids[k]! } }), bo = `?acting=${encodeURIComponent(ids.Bo!)}`;
    // Equipped, it grants its action; in a backpack it doesn't, and asking anyway is refused.
    assert.deepEqual((await t.sight("Ada")).sight.declares.map((d: any) => d.words), ["Move", "Long shot"]);
    assert.deepEqual((await t.ok(`${t.r}/sight${bo}`, s.gm)).sight.declares.map((d: any) => d.words), ["Move"]);
    const no = await t.declare("gm", "action:shot", at("Ada"), bo);
    assert.deepEqual([no.status, no.body.message], [422, "That isn't something you can do."]);

    // Can move reads the walking speed out of the map, and so does how far it goes.
    assert.equal((await t.declare("Ada", "action:move", { to: { spot: { x: 0, y: -60 } } })).status, 200);
    await second(); assert.deepEqual((await t.spots()).Ada, [0, -10]);
    for (let i = 0; i < 4; i++) await second();
    assert.deepEqual((await t.spots()).Ada, [0, -40]);

    // Two shots in the same second both count, and the next second reads what they left.
    for (const who of ["Ada", "Ben"]) assert.equal((await t.declare(who, "action:shot", at("Bo"))).status, 200);
    assert.equal((await t.declare("gm", "action:move", { to: { spot: { x: 0, y: 90 } } }, bo)).status, 200);
    await second();
    assert.deepEqual(await changes(t), ["Bo Health 10 7", "Bo Health 7 4"]);
    assert.ok((await t.sight("Ada")).doing.length, "7 for each of them, so it isn't little yet");

    // Another server on the same stores goes on from there.
    again = await setUp([], undefined, s.t.repos as never, undefined, undefined, undefined, undefined, null);
    const later = secondOf({ ...s, t: again } as never, t);
    await later();
    assert.deepEqual((await changes(t)).slice(2), ["Bo Health 4 1", "Bo Health 1 -2"], "nothing says what 0 means");
    const log = await t.log();
    assert.ok(log.some((e) => e.type === "action" && e.name === "Bo" && e.how === "interrupted"), "the rule that heard it was hurting ended its move");
    assert.ok(log.some((e) => e.type === "rule" && /is hurting/.test(e.words)));

    // A new model is read at once: no speed for walking, so Can move says no.
    const slow = model().map((c) => (c.id === "movement" ? { ...c, values: { "sp/mtswim": 10 } } : c));
    await s.draw(diagram([...slow, ...steps], s.sys.diagram.wires));
    await later(); const before = (await t.spots()).Ada;
    assert.equal((await t.declare("Ada", "action:move", { to: { spot: { x: 0, y: 0 } } })).status, 200);
    await later(); assert.deepEqual((await t.spots()).Ada, before);
  } finally { await s.t.app.close(); await again?.app.close(); }
});

test("in another model: a value of something someone has, and an action that goes on when what granted it no longer does", async () => {
  const s = await start(undefined, undefined, null);
  try {
    const doc = (grant: boolean): object => diagram([
      entity("oven", "Oven", [plain("o1", "heat"), plain("o2", "lit", "Boolean"), ...(grant ? [grants("g", "bake", "Bake")] : [])], { values: { o1: 100 } }), entity("grill", "Grill", [], { kindOf: "oven", values: { o2: false } }),
      entity("cook", "Cook", [field("c1", "station", "Oven", is("oven")), field("c2", "spare", "Shed", is("shed")), handles("h", "Bake", "bake", "e")], { stands: "all", values: { c1: "grill", c2: "shed" } }), entity("shed", "Shed", [field("sh", "stored", "Oven", is("oven"))], { values: { sh: "oven" } }),
      entity("bake", "Bake", [plain("b1", "seconds"), event("e", "baking", "what:Bake, who:Cook", "second", "b1")], { values: { b1: 3 } }),
      handler("on", "h", [["what", "Bake"], ["who", "Cook"]]), get("st", "station", "Oven", "cook", "Cook", "c1"), change("hot", { owner: "oven", field: "o1", type: "Number", way: "gain", value: 0.5 }), change("light", { owner: "oven", field: "o2", type: "Boolean", way: "becomes", value: true })],
    wired("on.triggered > hot.when", "on.who > st.source", "st.station > hot.target", "hot.changed > light.when", "st.station > light.target"));
    await s.draw(doc(true));
    assert.deepEqual(s.problems(), [null]);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 20, y: 0 } } }), second = secondOf(s, t);
    assert.deepEqual((await t.sight("Ada")).sight.declares.map((d: any) => d.words), ["Bake"], "a kind of oven grants what an oven does, once");
    assert.equal((await t.declare("Ada", "action:bake", {})).status, 200);
    await second();
    assert.deepEqual(await changes(t), ["Ada Grill: Heat 100 100.5", "Ada Grill: Lit false true"], "only Ada's, and only the one that's used");
    await s.draw(doc(false));
    assert.deepEqual((await t.sight("Ada")).sight.declares, []);
    assert.equal((await t.declare("Ben", "action:bake", {})).status, 422);
    for (let i = 0; i < 3; i++) await second();
    const over = (await t.log()).find((e) => e.type === "action");
    assert.deepEqual([over.how, over.seconds], ["completed", 3], "only a rule ends it sooner");
    assert.deepEqual((await changes(t)).slice(2), ["Ada Grill: Heat 100.5 101", "Ada Grill: Heat 101 101.5"], "lit already, so nothing changed there");
  } finally { await s.t.app.close(); }
});
