import assert from "node:assert/strict";
import test from "node:test";
import { apart, askMove, asks, type Drawn, diagram, each, entity, event, field, handler, handles, isa, listOf, n, number, onlyIf, plain, pointing, publish, read, start, tile, values, where, wired } from "./drawing.ts";

const enumOf = (id: string, name: string, of: string, words: string) => field(id, name, words, { kind: "enum", id: of });
const spot = (x: number, y: number) => ({ $is: "position", x, y });

test("four movement rules, one per strategy: each works out where, and only its own acts", async () => {
  const s = await start();
  try {
    const kinds = ["evade", "follow", "pursue"], rules = ["go", ...kinds];
    const model = [values("how", "Method", "walk", "fly"), values("st", "Strategy", ...kinds),
      entity("action", "Action", [plain("a1", "name", "Text")]), entity("move", "Move", [enumOf("m1", "strategy", "st", "Strategy"), enumOf("m2", "method", "how", "Method")], { kindOf: "action" }),
      entity("movement", "Movement", [field("v1", "speeds", "Map of Method to Integer", { kind: "map", key: "how", value: { kind: "primitive", name: "Integer" } }), listOf("v2", "actions", "action", "Action")]),
      entity("creature", "Creature", [plain("c1", "name", "Text"), field("c2", "movement", "Movement", { kind: "entity", id: "movement" }), listOf("c3", "followers", "creature", "Creature"),
        event("dec", "movement declared", "mover:Creature, action:Action, target:One of Creature, Position"), event("moved", "moved", "who:Creature"),
        ...rules.map((k) => handles("r-" + k, k, "creature", "dec")), handles("r-again", "Follow again", "creature", "moved")])];
    await s.draw(diagram(model));
    const { id: list } = s.sys.vocabulary.enums.find((e: any) => e.name === "Strategy");
    const strategy = (name: string, test: object[]) => s.make("condition", name, [{ id: "act", name: "act", type: "action" }], [n("as", "isa", [{ from: "inputs", port: "act" }], { pick: "move" }), n("r", "read", [{ from: "as" }], { path: ["strategy"] }), ...test]);
    const is: Record<string, any> = { go: await strategy("No strategy", [n("e", "equals", [{ from: "r" }, { value: null }]), n("b", "all", [{ from: "as", port: "is" }, { from: "e" }]), n("result", "result", [{ from: "b" }])]) };
    for (const k of kinds) is[k] = await strategy("Strategy is " + k, [n("l", "enum", [], { list }), n("p", "select", [{ from: "l" }], { pick: k }), n("e", "equals", [{ from: "r" }, { from: "p" }]), n("result", "result", [{ from: "e" }])]);
    const speed = await s.make("formula", "Speed", [{ id: "who", name: "who", type: "creature" }, { id: "act", name: "act", type: "action" }], [n("m", "read", [{ from: "inputs", port: "who" }], { path: ["movement", "speeds"] }), n("as", "isa", [{ from: "inputs", port: "act" }], { pick: "move" }), n("by", "read", [{ from: "as" }], { path: ["method"] }), n("l", "lookup", [{ from: "m" }, { from: "by" }]), n("result", "result", [{ from: "l" }])]);

    const cards: Drawn[] = [], wires: string[] = [];
    for (const k of rules) {
      const to = k === "go" ? isa("goAs", "position", "Position") : isa(k + "As", "creature", "Creature");
      cards.push(handler(k, "r-" + k, [["mover", "Creature"], ["action", "Action"], ["target", "One of Creature, Position"]]), asks(k + "If", is[k]), onlyIf(k + "Gate"), to, tile(k + "Speed", speed), askMove(k + "Ask"));
      wires.push(`${k}.triggered > ${k}Gate.when`, `${k}.action > ${k}If.act`, `${k}If.result > ${k}Gate.if`, `${k}Gate.yes > ${k}Ask.when`, `${k}.mover > ${k}Ask.thing`, `${k}.target > ${k}As.thing`, `${k}.mover > ${k}Speed.who`, `${k}.action > ${k}Speed.act`, `${k}Speed.result > ${k}Ask.most`);
      if (k !== "go") { cards.push(where(k + "There")); wires.push(`${k}As.as > ${k}There.thing`); }
    }
    cards.push(where("evadeHere"), pointing("evadeTo", "away from"), where("followHere"), number("near", 5), pointing("followTo", "toward"));
    wires.push("goAs.as > goAsk.to", "pursueThere.position > pursueAsk.to",
      "evade.mover > evadeHere.thing", "evadeHere.position > evadeTo.from", "evadeThere.position > evadeTo.other", "evadeSpeed.result > evadeTo.feet", "evadeTo.position > evadeAsk.to",
      // Within five feet of who it follows, on the side it comes from.
      "follow.mover > followHere.thing", "followThere.position > followTo.from", "followHere.position > followTo.other", "near.value > followTo.feet", "followTo.position > followAsk.to");
    // Who it follows has moved: everyone the model says is following asks to move again.
    cards.push(handler("again", "r-again", [["who", "Creature"]]), read("list", "Creature", ["followers", "Creature[]", { root: "creature", path: [], owner: "creature", field: "c3" }]), each("loop", "Creature"), where("aThere"), where("aHere"), number("aNear", 5), pointing("aTo", "toward"), askMove("aAsk"));
    wires.push("again.triggered > aAsk.when", "again.who > list.source", "list.followers > loop.collection", "loop.current > aAsk.thing", "loop.current > aHere.thing", "again.who > aThere.thing", "aThere.position > aTo.from", "aHere.position > aTo.other", "aNear.value > aTo.feet", "aTo.position > aAsk.to");
    await s.draw(diagram([...model, ...cards], wired(...wires)));
    assert.deepEqual(s.problems(), [null, null, null, null, null]);

    const ada = { $is: "creature", name: "Ada", $at: { x: 10, y: 10 }, movement: { speeds: { walk: 30 }, actions: [] } }, bo = { $is: "creature", name: "Bo", $at: { x: 4, y: 2 } };
    const run = async (more: object, target: object, mover: object = ada) => (await s.send({ type: "dec", mover, action: { $is: "move", method: "walk", ...more }, target })).events.slice(1).map((e) => [e.type, e.by, e.thing.name, e.to, e.atMost]);
    assert.deepEqual(await run({}, spot(12.5, 3.25)), [["MoveAsked", "drawn:go", "Ada", spot(12.5, 3.25), 30]]);
    assert.deepEqual(await run({ strategy: "evade" }, bo), [["MoveAsked", "drawn:evade", "Ada", spot(28, 34), 30]], "30 feet straight away from Bo");
    assert.deepEqual(await run({ strategy: "follow" }, bo), [["MoveAsked", "drawn:follow", "Ada", spot(7, 6), 30]], "5 feet short of Bo");
    assert.deepEqual(await run({ strategy: "pursue" }, bo), [["MoveAsked", "drawn:pursue", "Ada", spot(4, 2), 30]]);
    assert.deepEqual(await run({ strategy: "pursue" }, spot(1, 1)), [], "a pursuit needs a creature");
    assert.deepEqual(await run({ strategy: "pursue", method: "fly" }, bo), [], "no such speed isn't no limit");
    assert.deepEqual(await run({ strategy: "evade" }, { $is: "creature", name: "Cy" }), [], "someone who isn't on the map");

    const moved = await s.send({ type: "moved", who: { ...bo, $at: { x: 10, y: 20 }, followers: [ada] } });
    assert.deepEqual(moved.events.slice(1).map((e) => [e.type, e.thing.name, e.to, e.atMost]), [["MoveAsked", "Ada", spot(10, 15), null]]);
    assert.equal(moved.words.at(-1), "Ada is to move to 10, 15.");
  } finally { await s.t.app.close(); }
});

test("positions in a system with no movement at all: fields, lists, maps, events and a formula", async () => {
  const s = await start();
  try {
    const position = { kind: "primitive", name: "Position" };
    const model = [values("ph", "Phase", "dawn", "dusk"), entity("lamp", "Lamp", [plain("l1", "stands", "Position"), field("l2", "posts", "List of Position", { kind: "list", of: position }), field("l3", "by phase", "Map of Phase to Position", { kind: "map", key: "ph", value: position }),
      event("lit", "lit", "lamp:Lamp, at:Position, past:Position[]"), event("lights", "lights as far as", "lamp:Lamp, feet:Integer, straight:Integer"), handles("h", "Light", "lamp", "lit")])];
    await s.draw(diagram(model));
    assert.deepEqual(Object.values(s.sys.vocabulary.types).filter((t: any) => t.canvas === "Position").length, 1);
    const far = await s.make("formula", "How far", [{ id: "a", name: "a", type: "position" }, { id: "b", name: "b", type: "position" }], [n("f", "call", [{ from: "inputs", port: "a" }, { from: "inputs", port: "b" }], { fn: "feetBetween" }), n("result", "result", [{ from: "f" }])]);
    const cards = [...model, handler("on", "h", [["lamp", "Lamp"], ["at", "Position"], ["past", "Position[]"]]), read("r", "Lamp", ["stands", "Position", { root: "lamp", path: [], owner: "lamp", field: "l1" }]), tile("far", far), apart("same"), publish("p", "lamp", "lights", [["lamp", "Lamp"], ["feet", "Integer"], ["straight", "Integer"]])];
    await s.draw(diagram(cards, wired("on.triggered > p.when", "on.lamp > p.lamp", "on.lamp > r.source", "r.stands > far.a", "on.at > far.b", "r.stands > same.from", "on.at > same.to", "far.result > p.feet", "same.feet > p.straight")));
    assert.deepEqual(s.problems(), [null]);
    const { events } = await s.send({ type: "lit", lamp: { stands: spot(0, 0) }, at: spot(3, 4.5), past: [spot(1, 1)] });
    assert.deepEqual([events[1].feet, events[1].straight], [6, 6], "5.4 feet is not within 5");
    await assert.rejects(s.send({ type: "lit", lamp: { stands: spot(0, 0) }, at: spot(3, 4), past: [spot(1, 1), { x: 2 }] }), /“lit”: past: entry 2 isn.t a position/);
  } finally { await s.t.app.close(); }
});
