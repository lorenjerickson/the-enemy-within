/** If / else in a drawn rule: what a value is the same as says what happens, and a yes or no says when a step runs. */
import assert from "node:assert/strict";
import test from "node:test";
import { type Drawn, asks, byEnum, change, diagram, each, entity, event, field, handler, handles, ifElse, inp, isa, link, n, number, onlyIf, out, picked, plain, publish, read, start, tile, values, wired } from "./drawing.ts";

test("one rule reads an action's strategy, and only the step for that one runs; a plain move is none of them", async () => {
  const s = await start();
  try {
    const kinds = ["evade", "follow", "pursue"], carried: [string, string][] = [["mover", "Creature"], ["action", "Action"]], to = ["evade", "follow", "pursue", "plain"];
    const model = [values("st", "Strategy", ...kinds), entity("action", "Action"), entity("shout", "Shout", [], { kindOf: "action" }),
      entity("move", "Move", [field("m1", "strategy", "Strategy", { kind: "enum", id: "st" })], { kindOf: "action" }),
      entity("creature", "Creature", [event("dec", "movement declared", "mover:Creature, action:Action"), ...to.map((k) => event("did-" + k, "did " + k, "mover:Creature")), handles("r", "Move", "creature", "dec")])];
    const cards = [...model, handler("on", "r", carried), isa("as", "move", "Move"), read("its", "Move", ["strategy", "Strategy", { root: "move", owner: "move", field: "m1" }]),
      ...kinds.flatMap((k) => picked(k, "st", "Strategy", k)), ifElse("which", "Strategy", 3), ...to.map((k) => publish("p-" + k, "creature", "did-" + k, [["mover", "Creature"]]))];
    const wires = ["on.action > as.thing", "as.as > its.source", "its.strategy > which.value", ...kinds.flatMap((k, i) => [`${k}All.values > ${k}.enum`, `${k}.value > which.case${i + 1}`]),
      // One is let through by "if", the others are started by "when".
      "on.triggered > p-evade.when", "which.then1 > p-evade.if", "which.then2 > p-follow.when", "which.then3 > p-pursue.when", "which.else > p-plain.when", ...to.map((k) => `on.mover > p-${k}.mover`)];
    await s.draw(diagram(cards, wired(...wires)));
    assert.deepEqual(s.problems(), [null]);
    const run = async (action: object) => (await s.send({ type: "dec", mover: { $is: "creature" }, action })).types.slice(1);
    for (const k of kinds) assert.deepEqual(await run({ $is: "move", strategy: k }), ["did " + k]);
    assert.deepEqual([await run({ $is: "move" }), await run({ $is: "shout" })], [["did plain"], ["did plain"]], "no strategy, and not a move at all");

    const again = (ws: string[], cs: Drawn[] = cards) => s.draw(diagram(cs, wired(...ws))).then(() => s.problems());
    assert.deepEqual(await again(wires.filter((w) => w !== "follow.value > which.case2" && !w.endsWith("> follow.enum")), cards.filter((c) => !c.id.startsWith("follow"))), ["If / else needs case 2."]);
    assert.deepEqual(await again(wires, cards.map((c) => (c.id === "follow" ? { ...c, pick: undefined } : c))), ["Choose which value Select gives."]);
    assert.deepEqual(await again([...wires.filter((w) => w !== "follow.value > which.case2" && !w.endsWith("> follow.enum")), "on.mover > which.case2"], cards.filter((c) => !c.id.startsWith("follow"))), ["case 2 takes Strategy, not Creature."]);
    assert.deepEqual(await again(wires.filter((w) => !w.startsWith("evadeAll"))), ["Select needs an enum."]);
    // A value's new name is the one it's compared with from then on.
    const named = cards.map((c) => (c.id === "st" ? { ...c, rows: c.rows.map((r) => (r.name === "follow" ? { ...r, name: "shadow" } : r)) } : c));
    assert.deepEqual(await again(wires, named), [null]);
    assert.deepEqual([await run({ $is: "move", strategy: "shadow" }), await run({ $is: "move", strategy: "follow" })], [["did follow"], ["did plain"]]);
  } finally { await s.t.app.close(); }
});

test("in a system of kilns: numbers and text, the first of two equal cases, a missing value, and what a step changes doesn't change which case it was", async () => {
  const s = await start();
  try {
    const own = ["a", "b", "c", "d"], model = [entity("kiln", "Kiln", [plain("k1", "heat"), plain("k2", "glaze", "Text"), plain("k3", "wanted", "Text"), event("fired", "fired", "kiln:Kiln, hot:Boolean"), ...own.map((k) => event(k, "said " + k, "kiln:Kiln")), handles("h", "Fire", "kiln", "fired")])];
    const prop = (name: string, type: string, f: string): [string, string, object] => [name, type, { root: "kiln", owner: "kiln", field: f }], say = (k: string) => publish("p" + k, "kiln", k, [["kiln", "Kiln"]]);
    const on = handler("on", "h", [["kiln", "Kiln"], ["hot", "Boolean"]]), kiln = read("its", "Kiln", prop("heat", "Integer", "k1"), prop("glaze", "Text", "k2"), prop("wanted", "Text", "k3"));
    const given = own.map((k) => `on.kiln > p${k}.kiln`), draw = async (cards: Drawn[], ...ws: string[]) => { await s.draw(diagram([...model, on, kiln, ...cards], wired("on.kiln > its.source", ...ws))); assert.deepEqual(s.problems(), [null]); };
    const run = async (k: object, hot = true) => (await s.send({ type: "fired", kiln: { $is: "kiln", ...k }, hot })).types.slice(1);

    await draw([number("n1", 5), number("n2", 5), number("n3", 0), ifElse("which", "Integer", 3), ...own.map(say)], "its.heat > which.value", "n1.value > which.case1", "n2.value > which.case2", "n3.value > which.case3",
      "which.then1 > pa.when", "which.then2 > pb.when", "which.then3 > pc.when", "which.else > pd.when", ...given);
    assert.deepEqual([await run({ heat: 5 }), await run({ heat: 0 }), await run({ heat: 7 }), await run({})], [["said a"], ["said c"], ["said d"], ["said d"]]);

    await draw([ifElse("which", "Text", 1), say("a"), say("b")], "its.glaze > which.value", "its.wanted > which.case1", "which.then1 > pa.when", "which.else > pb.when", ...given.slice(0, 2));
    assert.deepEqual([await run({ glaze: "red", wanted: "red" }), await run({ glaze: "red", wanted: "blue" }), await run({ glaze: "red" }), await run({})], [["said a"], ["said b"], ["said b"], ["said b"]]);

    // Case 1 makes the heat what case 2 is: case 2 still isn't the one.
    await draw([number("n1", 5), number("n2", 9), ifElse("which", "Integer", 2), change("up", { type: "Integer", owner: "kiln", field: "k1", way: "becomes", value: 9 }), say("b"), say("c")], "its.heat > which.value", "n1.value > which.case1", "n2.value > which.case2",
      "which.then1 > up.when", "on.kiln > up.target", "which.then2 > pb.when", "which.else > pc.when", ...given.slice(1, 3));
    assert.deepEqual([(await run({ heat: 5 })).length, await run({ heat: 9 }), await run({ heat: 1 })], [1, ["said b"], ["said c"]]);

    // Any yes or no can say when: what follows it waits for it too, and what's on triggered always runs.
    await s.draw(diagram([...model, on, onlyIf("gate"), ...own.map(say)], wired("on.hot > pa.when", "pa.published > pb.when", "on.triggered > pc.when", "on.hot > gate.when", "on.hot > gate.if", "gate.yes > pd.when", ...given)));
    assert.deepEqual(s.problems(), [null]);
    assert.deepEqual([await run({}, true), await run({}, false)], [["said a", "said b", "said c", "said d"], ["said c"]]);
  } finally { await s.t.app.close(); }
});

test("inside a For each, each one has its own case", async () => {
  const s = await start();
  try {
    const model = [entity("yard", "Yard", [link("y1", "kilns", "kiln", "Kiln[]"), event("day", "day began", "yard:Yard"), handles("h", "Day", "yard", "day")]), entity("kiln", "Kiln", [plain("k1", "heat"), event("a", "is cold", "kiln:Kiln"), event("b", "is warm", "kiln:Kiln")])];
    await s.draw(diagram([...model, handler("on", "h", [["yard", "Yard"]]), read("all", "Yard", ["kilns", "Kiln[]", { root: "yard", owner: "yard", field: "y1" }]), each("loop", "Kiln"), read("its", "Kiln", ["heat", "Integer", { root: "kiln", owner: "kiln", field: "k1" }]), number("zero", 0), ifElse("which", "Integer", 1), publish("pa", "kiln", "a", [["kiln", "Kiln"]]), publish("pb", "kiln", "b", [["kiln", "Kiln"]])],
      wired("on.yard > all.source", "all.kilns > loop.collection", "loop.current > its.source", "its.heat > which.value", "zero.value > which.case1", "which.then1 > pa.when", "which.else > pb.when", "loop.current > pa.kiln", "loop.current > pb.kiln")));
    assert.deepEqual(s.problems(), [null]);
    assert.deepEqual((await s.send({ type: "day", yard: { kilns: [0, 3, 0].map((heat, i) => ({ $is: "kiln", heat, i })) } })).types.slice(1), ["is cold", "is warm", "is cold"]);
  } finally { await s.t.app.close(); }
});

test("an enum's own values are the cases: each output leads to its own step, in any system", async () => {
  const s = await start();
  try {
    for (const [name, field1, all] of [["Gait", "gait", ["walk", "run", "swim"]], ["Glaze", "finish", ["matte", "clear"]]] as [string, string, string[]][]) {
      const to = [...all, "none"], model = (words = all) => [{ ...values("en", name, ...all), rows: all.map((v, i) => ({ id: "en" + v, group: "Values", name: words[i], type: "" })) } as Drawn,
        entity("thing", "Thing", [field("t1", field1, name, { kind: "enum", id: "en" }), event("ev", "began", "thing:Thing"), ...to.map((k) => event("d-" + k, "did " + k, "thing:Thing")), handles("h", "Begin", "thing", "ev")])];
      const steps = [handler("on", "h", [["thing", "Thing"]]), read("its", "Thing", [field1, name, { root: "thing", owner: "thing", field: "t1" }]), byEnum("which", "en", name, ...all), ...to.map((k) => publish("p-" + k, "thing", "d-" + k, [["thing", "Thing"]]))];
      const ws = wired("on.thing > its.source", `its.${field1} > which.value`, ...all.map((k) => `which.${k} > p-${k}.when`), "which.else > p-none.when", ...to.map((k) => `on.thing > p-${k}.thing`));
      const run = async (v?: string) => (await s.send({ type: "ev", thing: { $is: "thing", ...(v ? { [field1]: v } : {}) } })).types.slice(1);
      await s.draw(diagram([]));
      await s.draw(diagram([...model(), ...steps], ws));
      assert.deepEqual(s.problems(), [null]);
      for (const v of all) assert.deepEqual(await run(v), ["did " + v]);
      assert.deepEqual(await run(), ["did none"]);
      await s.draw(diagram([...model(["renamed", ...all.slice(1)]), ...steps], ws));
      assert.deepEqual([s.problems(), await run("renamed"), await run(all[0])], [[null], ["did " + all[0]], ["did none"]]);
      assert.deepEqual((await s.draw(diagram([...model(), ...steps], ws.filter((w) => w.targetHandle !== "which.value"))), s.problems()), ["If / else needs value."]);
    }
  } finally { await s.t.app.close(); }
});

test("the same block in a condition a rule asks, with a check of its own for two of the values; and a formula's number for each value", async () => {
  const s = await start();
  try {
    const all = ["walk", "run", "swim"], gait = field("m1", "gait", "Gait", { kind: "enum", id: "en" });
    const model = [values("en", "Gait", ...all), entity("move", "Move", [gait]), entity("thing", "Thing", [plain("t1", "weight"), event("ev", "began", "thing:Thing, move:Move"), event("yes", "allowed", "thing:Thing, cost:Integer"), handles("h", "Begin", "thing", "ev")])];
    await s.draw(diagram(model));
    const list = s.sys.enums.find((e: any) => e.name === "Gait").id, at = (from: string, port?: string) => ({ from, ...(port ? { port } : {}) });
    const its = n("g", "read", [at("inputs", "move")], { path: ["gait"] }), move = { id: "move", name: "move", type: "move" };
    const able = await s.make("condition", "Is able", [{ id: "thing", name: "thing", type: "thing" }, move], [its, n("w", "read", [at("inputs", "thing")], { path: ["weight"] }), n("by", "cases", [at("g")], { list }),
      n("heavy", "compare", [at("w"), { value: 10 }], { op: ">" }), n("light", "compare", [at("w"), { value: 5 }], { op: "<" }),
      n("a", "all", [at("by", "=walk"), at("heavy")]), n("b", "all", [at("by", "=run"), at("light")]), n("any", "any", [at("a"), at("b")]), n("result", "result", [at("any")])]);
    const cost = await s.make("formula", "Cost", [move], [its, n("p", "branch", [at("g"), { value: 0 }, { value: 1 }, { value: 2 }, { value: 4 }], { cases: all }), n("result", "result", [at("p")])]);
    assert.deepEqual(able.graph.nodes.filter((x: any) => x.kind === "cases").map((x: any) => [x.list, x.in.length]), [[list, 1]]);
    const steps = [handler("on", "h", [["thing", "Thing"], ["move", "Move"]]), asks("can", able), tile("cost", cost), publish("p", "thing", "yes", [["thing", "Thing"], ["cost", "Integer"]])];
    const ws = wired("on.thing > can.thing", "on.move > can.move", "on.move > cost.move", "can.result > p.when", "on.thing > p.thing", "cost.result > p.cost");
    await s.draw(diagram([...model, ...steps], ws));
    assert.deepEqual(s.problems(), [null]);
    const costs = async (weight: number, gait?: string) => (await s.send({ type: "ev", thing: { $is: "thing", weight }, move: { $is: "move", ...(gait ? { gait } : {}) } })).events.slice(1).map((e) => e.cost);
    assert.deepEqual([await costs(12, "walk"), await costs(3, "walk"), await costs(12, "run"), await costs(3, "run"), await costs(12, "swim"), await costs(3)], [[1], [], [], [2], [], []]);
  } finally { await s.t.app.close(); }
});
