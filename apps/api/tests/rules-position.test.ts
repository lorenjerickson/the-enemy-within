import assert from "node:assert/strict";
import test from "node:test";
import { apart, askMove, asks, type Drawn, diagram, each, entity, event, field, handler, handles, isa, listOf, n, number, onlyIf, plain, pointing, publish, read, start, tile, values, where, wired } from "./drawing.ts";
import { fourMoves } from "./four-moves.ts";

const spot = (x: number, y: number) => ({ $is: "position", x, y });

test("four movement rules, one per strategy: each works out where, and only its own acts", async () => {
  const s = await start();
  try {
    await fourMoves(s);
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
      event("lit", "lit", "lamp:Lamp, at:Position, past:Position[]"), event("lights", "lights as far as", "lamp:Lamp, feet:Number, straight:Number"), handles("h", "Light", "lamp", "lit")])];
    await s.draw(diagram(model));
    assert.deepEqual(Object.values(s.sys.vocabulary.types).filter((t: any) => t.canvas === "Position").length, 1);
    const far = await s.make("formula", "How far", [{ id: "a", name: "a", type: "position" }, { id: "b", name: "b", type: "position" }], [n("f", "call", [{ from: "inputs", port: "a" }, { from: "inputs", port: "b" }], { fn: "feetBetween" }), n("result", "result", [{ from: "f" }])]);
    const cards = [...model, handler("on", "h", [["lamp", "Lamp"], ["at", "Position"], ["past", "Position[]"]]), read("r", "Lamp", ["stands", "Position", { root: "lamp", path: [], owner: "lamp", field: "l1" }]), tile("far", far), apart("same"), publish("p", "lamp", "lights", [["lamp", "Lamp"], ["feet", "Number"], ["straight", "Number"]])];
    await s.draw(diagram(cards, wired("on.triggered > p.when", "on.lamp > p.lamp", "on.lamp > r.source", "r.stands > far.a", "on.at > far.b", "r.stands > same.from", "on.at > same.to", "far.result > p.feet", "same.feet > p.straight")));
    assert.deepEqual(s.problems(), [null]);
    const { events } = await s.send({ type: "lit", lamp: { stands: spot(0, 0) }, at: spot(3, 4.5), past: [spot(1, 1)] });
    assert.deepEqual([events[1].feet, events[1].straight], [5.408327, 5.408327], "as far as it is");
    await assert.rejects(s.send({ type: "lit", lamp: { stands: spot(0, 0) }, at: spot(3, 4), past: [spot(1, 1), { x: 2 }] }), /“lit”: past: entry 2 isn.t a position/);
  } finally { await s.t.app.close(); }
});

test("a rule and a condition read an area's shape, sizes and position; what an area hasn't got doesn't happen", async () => {
  const s = await start();
  try {
    const model = [entity("trap", "Trap", [plain("t1", "blast", "Area"), event("goes", "goes", "trap:Trap, at:Position"), event("hits", "hits", "trap:Trap, feet:Number, radius:Number, shape:Text"), handles("h", "Blast", "trap", "goes")])];
    await s.draw(diagram(model));
    const is = await s.make("condition", "Long and narrow", [{ id: "t", name: "trap", type: "trap" }], [n("l", "read", [{ from: "inputs", port: "t" }], { path: ["blast", "length"] }), n("w", "read", [{ from: "inputs", port: "t" }], { path: ["blast", "width"] }), n("c", "compare", [{ from: "l" }, { from: "w" }], { op: ">" }), n("result", "result", [{ from: "c" }])]);
    assert.ok(is.id);
    const part = (part: string) => ({ root: "trap", owner: "trap", field: "t1", part });
    const cards = [...model, handler("on", "h", [["trap", "Trap"], ["at", "Position"]]), read("r", "Trap", ["radius", "Number", part("radius")], ["shape", "Text", part("shape")], ["position", "Position", part("position")]), apart("far"), publish("p", "trap", "hits", [["trap", "Trap"], ["feet", "Number"], ["radius", "Number"], ["shape", "Text"]])];
    await s.draw(diagram(cards, wired("on.triggered > p.when", "on.trap > p.trap", "on.trap > r.source", "r.position > far.from", "on.at > far.to", "far.feet > p.feet", "r.radius > p.radius", "r.shape > p.shape")));
    assert.deepEqual(s.problems(), [null]);
    const send = async (blast?: object) => (await s.send({ type: "goes", trap: { $is: "trap", ...(blast ? { blast: { $is: "area", facing: 0, ...blast } } : {}) }, at: spot(3, 4) })).events.slice(1).map((e) => [e.feet, e.radius, e.shape]);
    assert.deepEqual([await send({ shape: "circle", radius: 20, position: spot(0, 0) }), await send({ shape: "circle", radius: 20 }), await send({ shape: "line", length: 5, position: spot(0, 0) }), await send()], [[[5, 20, "circle"]], [], [], []]);
  } finally { await s.t.app.close(); }
});

test("a rule reads how long a line is", async () => {
  const s = await start();
  try {
    const model = [entity("wall", "Wall", [plain("w1", "run", "Line"), event("hit", "is hit", "wall:Wall"), event("falls", "falls", "wall:Wall, feet:Number, along:Position[]"), handles("h", "Fall", "wall", "hit")])], part = (part: string) => ({ root: "wall", owner: "wall", field: "w1", part });
    await s.draw(diagram([...model, handler("on", "h", [["wall", "Wall"]]), read("r", "Wall", ["length", "Number", part("length")], ["points", "Position[]", part("points")]), publish("p", "wall", "falls", [["wall", "Wall"], ["feet", "Number"], ["along", "Position[]"]])], wired("on.triggered > p.when", "on.wall > p.wall", "on.wall > r.source", "r.length > p.feet", "r.points > p.along")));
    assert.deepEqual(s.problems(), [null]);
    const run = { $is: "line", length: 5, points: [spot(0, 0), spot(3, 4)] }, sent = async (wall: object) => (await s.send({ type: "hit", wall: { $is: "wall", ...wall } })).events.slice(1).map((e) => [e.feet, e.along]);
    assert.deepEqual([await sent({ run }), await sent({})], [[[5, run.points]], []]);
  } finally { await s.t.app.close(); }
});
