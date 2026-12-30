import assert from "node:assert/strict";
import test from "node:test";
import { type Drawn, asks, change, diagram, entity, event, field, handler, handles, isa, n, onlyIf, plain, publish, start, values, wired } from "./drawing.ts";

const enumOf = (id: string, name: string, of: string, words: string) => field(id, name, words, { kind: "enum", id: of });

test("one event says what was chosen, whatever it is, and each choice has its own rule", async () => {
  const s = await start();
  try {
    const kinds = ["evade", "follow", "pursue"];
    const model = [values("st", "Strategy", ...kinds), entity("action", "Action", [plain("a1", "name", "Text")]), entity("move", "Move", [enumOf("m1", "strategy", "st", "Strategy")], { kindOf: "action" }), entity("shout", "Shout", [], { kindOf: "action" }),
      entity("place", "Place", [plain("p1", "x"), plain("p2", "y")]), entity("room", "Room"),
      entity("creature", "Creature", [plain("c1", "tired"), event("dec", "movement declared", "mover:Creature, action:Action, target:One of Creature, Place, pace:Number"),
        event("by", "moved by someone", "mover:Creature, how:Text, who:Creature"), event("to", "went to a place", "mover:Creature, place:Place"), event("tell", "told", "about:One of Creature, Place"),
        handles("r-go", "Go", "creature", "dec"), ...kinds.map((k) => handles("r-" + k, k, "creature", "dec"))])];
    await s.draw(diagram(model));
    const sys = s.sys, list = sys.vocabulary.enums.find((e: any) => e.name !== "Blocking Type").id;
    const strategy = (name: string, test: (x: string) => object[]) => s.make("condition", name, [{ id: "act", name: "act", type: "action" }], [n("as", "isa", [{ from: "inputs", port: "act" }], { pick: "move" }), n("r", "read", [{ from: "as" }], { path: ["strategy"] }), ...test("r")]);
    const is = Object.fromEntries(await Promise.resolve(kinds).then(async (ks) => { const all: [string, any][] = []; for (const k of ks) all.push([k, await strategy("Strategy is " + k, (r) => [n("l", "enum", [], { list }), n("p", "select", [{ from: "l" }], { pick: k }), n("e", "equals", [{ from: r }, { from: "p" }]), n("result", "result", [{ from: "e" }])])]); return all; }));
    const plainMove = await strategy("No strategy", (r) => [n("e", "equals", [{ from: r }, { value: null }]), n("b", "all", [{ from: "as", port: "is" }, { from: "e" }]), n("result", "result", [{ from: "b" }])]);
    const carried: [string, string][] = [["mover", "Creature"], ["action", "Action"], ["target", "One of Creature, Place"], ["pace", "Number"]];
    const rule = (k: string, c: any, more: Drawn[], ...wires: string[]): [Drawn[], string[]] => [[handler(k, "r-" + k, carried), asks(k + "If", c), onlyIf(k + "Gate"), ...more], [`${k}.triggered > ${k}Gate.when`, `${k}.action > ${k}If.act`, `${k}If.result > ${k}Gate.if`, ...wires]];
    const tired = (k: string) => change(k + "Tire", { type: "Number", owner: "creature", field: "c1", way: "gain", value: 1 });
    const parts = [
      rule("go", plainMove, [isa("goAs", "place", "Place"), publish("goTo", "creature", "to", [["mover", "Creature"], ["place", "Place"]])], "goGate.yes > goTo.when", "go.target > goAs.thing", "go.mover > goTo.mover", "goAs.as > goTo.place"),
      // Two steps that don't follow one another, behind the one gate.
      ...kinds.map((k) => rule(k, is[k], [isa(k + "As", "creature", "Creature"), publish(k + "By", "creature", "tell", [["about", "One of Creature, Place"]]), tired(k)], `${k}Gate.yes > ${k}By.when`, `${k}Gate.yes > ${k}Tire.when`, `${k}.target > ${k}As.thing`, `${k}As.as > ${k}By.about`, `${k}.mover > ${k}Tire.target`)),
    ];
    await s.draw(diagram([...model, ...parts.flatMap(([c]) => c)], wired(...parts.flatMap(([, w]) => w))));
    assert.deepEqual(s.problems(), [null, null, null, null]);
    const ada = () => ({ $is: "creature", name: "Ada", tired: 0 }), bo = { $is: "creature", name: "Bo" }, gate = { $is: "place", x: 3, y: 4 };
    const run = async (action: object, target: object | null) => (await s.send({ type: "dec", mover: ada(), action, target, pace: 2 })).events.slice(1).map((e) => [e.type, e.by ?? null]);
    for (const k of kinds) assert.deepEqual(await run({ $is: "move", strategy: k }, bo), [["tell", null], ["ValueChanged", "drawn:" + k]], k);
    assert.deepEqual(await run({ $is: "move" }, gate), [["to", null]], "no strategy: only the plain one");
    assert.deepEqual(await run({ $is: "shout" }, bo), [], "not a move at all");
    await assert.rejects(run({ $is: "move" }, { $is: "room" }), /“movement declared”: target is a Room, not one of Creature, Place/);

    // Its choices follow a new name, and what isn't one of them doesn't go in.
    const all = [...model, ...parts.flatMap(([c]) => c)], bad = wired(...parts.flatMap(([, w]) => w)).filter((w) => w.targetHandle !== "evadeBy.about");
    await s.draw(diagram(all, [...bad, ...wired("evade.pace > evadeBy.about")]));
    assert.equal(s.problems()[1] ?? s.problems().find(Boolean), "about takes One of Creature, Place, not Number.");
  } finally { await s.t.app.close(); }
});

test("Only if stops everything after it, in any system", async () => {
  const s = await start();
  try {
    const model = [entity("kiln", "Kiln", [plain("k1", "heat"), event("fired", "fired", "kiln:Kiln, hot:Boolean"), event("a", "first", "kiln:Kiln"), event("b", "second", "kiln:Kiln"), event("c", "always", "kiln:Kiln"), handles("h", "Fire", "kiln", "fired")])];
    const say = (id: string) => publish("p" + id, "kiln", id, [["kiln", "Kiln"]]);
    const cards = [...model, handler("on", "h", [["kiln", "Kiln"], ["hot", "Boolean"]]), onlyIf("gate"), say("a"), say("b"), say("c")];
    const wires = ["on.triggered > gate.when", "on.hot > gate.if", "gate.yes > pa.when", "pa.published > pb.when", "on.triggered > pc.when", "on.kiln > pa.kiln", "on.kiln > pb.kiln", "on.kiln > pc.kiln"];
    await s.draw(diagram(cards, wired(...wires)));
    assert.deepEqual(s.problems(), [null]);
    const run = async (hot: boolean) => (await s.send({ type: "fired", kiln: { heat: 1 }, hot })).types.slice(1);
    assert.deepEqual([await run(true), await run(false)], [["first", "second", "always"], ["always"]]);
    const without = async (w: string) => { await s.draw(diagram(cards.filter((c) => w !== "gate.yes > pa.when" || !["pa", "pb"].includes(c.id)), wired(...wires.filter((x) => x !== w && (w !== "gate.yes > pa.when" || !/p[ab]\./.test(x)))))); return s.problems()[0]; };
    assert.equal(await without("on.hot > gate.if"), "Only if needs if.");
    assert.equal(await without("gate.yes > pa.when"), "Connect yes to what happens then.");
  } finally { await s.t.app.close(); }
});
