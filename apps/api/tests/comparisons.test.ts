/** Greater than, Less than, Equal to, Not equal to, In and Not in: the same six in a condition and on a rule, run by the engine. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { type Drawn, asks, diagram, entity, event, field, handler, handles, inp, link, listOf, n, number, out, plain, publish, read, start, step, wired } from "./drawing.ts";

const at = (from: string, port?: string) => ({ from, ...(port ? { port } : {}) });
const NUMBERS = { type: "List of Number", fieldType: { kind: "list", of: { kind: "primitive", name: "Number" } } };
const block = (id: string, called: string, a: string, b: string, more: object = {}): Drawn => { const [x, y] = /n$/.test(called) && !/than$/.test(called) ? ["item", "collection"] : ["first", "second"];
  return step(id, called, [inp(id + ".a", x!, a), inp(id + ".b", y!, b), out(id + ".result", "result", "Boolean"), out(id + ".x", x!, a), out(id + ".y", y!, b), out(id + ".false", "false", "Boolean")], more); };
/** Each with what it's called, the condition's own word for it, and its answers for: size under the limit, at it, over it; size missing; the other side missing. */
const SIX: [string, string, object, boolean[]][] = [
  ["Greater than", ">", {}, [false, false, true, false, false]], ["Greater than", ">=", { inclusive: true }, [false, true, true, false, false]],
  ["Less than", "<", {}, [true, false, false, false, false]], ["Less than", "<=", { inclusive: true }, [true, true, false, false, false]],
  ["Equal to", "==", {}, [false, true, false, false, false]], ["Not equal to", "!=", {}, [true, false, true, false, false]],
  ["In", "in", {}, [false, true, false, false, false]], ["Not in", "not in", {}, [true, false, true, false, false]],
];

for (const [thing, size, limit, marks] of [["creature", "speed", "burden", "scars"], ["kiln", "heat", "rating", "firings"]] as [string, string, string, string][])
  test(`each of the six, inclusive and not, in a condition and on a rule about a ${thing}`, async () => {
    const s = await start(), Thing = thing[0]!.toUpperCase() + thing.slice(1);
    try {
      const model = [entity(thing, Thing, [plain("f1", size), plain("f2", limit), field("f3", marks, NUMBERS.type, NUMBERS.fieldType), event("ev", "began", `who:${Thing}`), event("c", "condition says so", `who:${Thing}`), event("r", "rule says so", `who:${Thing}`), event("p", "passed on", "it:Number"), event("no", "rule says not", `who:${Thing}`), event("cn", "condition says not", `who:${Thing}`), handles("h", "Begin", thing, "ev")])];
      await s.draw(diagram(model));
      const props = (id: string, to: string, list: boolean) => read(id, Thing, [size, "Number", { root: thing, owner: thing, field: "f1" }], [list ? marks : limit, list ? "Number[]" : "Number", { root: thing, owner: thing, field: list ? "f3" : "f2" }]);
      for (const [i, [called, op, more, want]] of SIX.entries()) {
        const list = /in$/.test(op), other = list ? marks : limit;
        const c = await s.make("condition", "Test " + i, [{ id: "who", name: "who", type: thing }], [n("a", "read", [at("inputs", "who")], { path: [size] }), n("b", "read", [at("inputs", "who")], { path: [other] }), n("c", "compare", [at("a"), at("b")], { op }), n("result", "result", [at("c")])]);
        const not = await s.make("condition", "Not " + i, [{ id: "who", name: "who", type: thing }], [n("a", "read", [at("inputs", "who")], { path: [size] }), n("b", "read", [at("inputs", "who")], { path: [other] }), n("c", "compare", [at("a"), at("b")], { op }), n("result", "result", [at("c", "false")])]);
        assert.equal(not.graph.nodes.find((x: any) => x.kind === "result").in[0].port, "false", "the wire comes back on false");
        assert.deepEqual(c.graph.nodes.filter((x: any) => x.kind === "compare").map((x: any) => x.op), [op]);
        await s.draw(diagram([...model, handler("on", "h", [["who", Thing]]), props("its", thing, list), block("is", called, "Number", list ? "Number[]" : "Number", more), asks("q", c), asks("qn", not),
          publish("p1", thing, "c", [["who", Thing]]), publish("p2", thing, "r", [["who", Thing]]), publish("p3", thing, "p", [["it", "Number"]]), publish("p4", thing, "no", [["who", Thing]]), publish("p5", thing, "cn", [["who", Thing]])],
          wired(`on.who > its.source`, `its.${size} > is.a`, `its.${other} > is.b`, "is.result > p2.when", "is.x > p3.it", "is.result > p3.when", "on.who > p2.who", "is.false > p4.when", "on.who > p4.who", "qn.result > p5.when", "on.who > p5.who", "on.who > qn.who", "on.who > q.who", "q.result > p1.when", "on.who > p1.who")));
        assert.deepEqual(s.problems(), [null], called);
        const go = async (held: object) => { const r = await s.send({ type: "ev", who: { $is: thing, ...held } }); return [r.types.includes("condition says so"), r.types.includes("rule says so"), r.events.find((e) => e.type === "p")?.it, r.types.includes("rule says not"), r.types.includes("condition says not")]; };
        const right = (v: number) => (list ? [20, 99] : v), has = [10, 20, 30];
        const got = [...(await Promise.all(has.map((x) => go({ [size]: x, [other]: right(20) })))), await go({ [other]: right(20) }), await go({ [size]: 20 })];
        assert.deepEqual(got.map((g) => g[0]), want, `${called} ${op} in a condition`);
        assert.deepEqual(got.map((g) => g[1]), want, `${called} ${op} on a rule`);
        for (const k of [3, 4]) assert.deepEqual(got.map((g) => g[k]), want.map((w) => !w), `${called} ${op}: false whenever true isn't, ${k === 3 ? "on a rule" : "in a condition"}`);
        assert.deepEqual(got.map((g) => g[2]), [10, 20, 30, undefined, 20].map((x, j) => (want[j] ? x : undefined)), "and the operand it passes on");
      }
    } finally { await s.t.app.close(); }
  });

test("an operand passed on is used further along; zero is a value; two of the same thing are equal, and one is in a list of them", async () => {
  const s = await start();
  try {
    const model = [entity("cat", "Cat", [plain("c1", "lives"), listOf("c2", "friends", "cat", "Cat"), event("ev", "met", "who:Cat, other:Cat"), event("yes", "allowed", "who:Cat"), handles("h", "Meet", "cat", "ev")])];
    await s.draw(diagram(model));
    const cats = [{ id: "who", name: "who", type: "cat" }, { id: "other", name: "other", type: "cat" }];
    // More than 0, and then less than 9: the second takes the first's own operand.
    const between = await s.make("condition", "Some lives", cats, [n("l", "read", [at("inputs", "who")], { path: ["lives"] }), n("z", "constant", [], { value: 0 }), n("nine", "constant", [], { value: 9 }), n("a", "compare", [at("l"), at("z")], { op: ">=" }), n("b", "compare", [at("a", "first"), at("nine")], { op: "<" }),
      n("both", "all", [at("a"), at("b")]), n("result", "result", [at("both")])]);
    assert.deepEqual(between.graph.nodes.find((x: any) => x.op === "<").in[0].port, "first", "the wire comes back from where it was drawn");
    const friend = await s.make("condition", "Is a friend", cats, [n("f", "read", [at("inputs", "who")], { path: ["friends"] }), n("in", "compare", [at("inputs", "other"), at("f")], { op: "in" }), n("result", "result", [at("in")])]);
    const itself = await s.make("condition", "Is itself", cats, [n("e", "compare", [at("inputs", "who"), at("inputs", "other")], { op: "==" }), n("result", "result", [at("e")])]);
    const run = async (c: any, who: object, other: object) => {
      await s.draw(diagram([...model, handler("on", "h", [["who", "Cat"], ["other", "Cat"]]), asks("q", c), publish("p", "cat", "yes", [["who", "Cat"]])], wired("on.who > q.who", "on.other > q.other", "q.result > p.when", "on.who > p.who")));
      return (await s.send({ type: "ev", who, other })).types.includes("allowed");
    };
    const tom = { $is: "cat", lives: 0 }, kit = { $is: "cat", lives: 9 }, sam = { $is: "cat", lives: 4, friends: [tom] };
    assert.deepEqual([await run(between, tom, kit), await run(between, kit, tom), await run(friend, sam, tom), await run(friend, sam, kit), await run(friend, tom, sam), await run(itself, tom, tom), await run(itself, tom, kit)], [true, false, true, false, false, true, false]);
    // Two that can't be compared are refused, in words that say why.
    const refused = await s.t.call(`/systems/${s.sys.id}/conditions`, s.gm, { method: "POST", json: { revision: s.sys.revision, condition: { name: "Odd", examples: [], inputs: cats, graph: { nodes: [n("inputs", "inputs", []), n("l", "read", [at("inputs", "who")], { path: ["lives"] }), n("e", "compare", [at("l"), at("inputs", "other")], { op: "==" }), n("result", "result", [at("e")])] } } } });
    assert.match((refused.body as any).message, /Equal to takes two of the same type: Number and Cat differ/);
  } finally { await s.t.app.close(); }
});

test("on a rule, what a step changes doesn't change what a comparison said", async () => {
  const s = await start();
  try {
    const model = [entity("jar", "Jar", [plain("j1", "beans"), event("ev", "opened", "jar:Jar"), event("a", "had some", "jar:Jar"), event("b", "still counted", "jar:Jar"), handles("h", "Open", "jar", "ev")])];
    await s.draw(diagram([...model, handler("on", "h", [["jar", "Jar"]]), read("its", "Jar", ["beans", "Number", { root: "jar", owner: "jar", field: "j1" }]), number("zero", 0), block("is", "Greater than", "Number", "Number"),
      step("w", "Change value", [inp("w.target", "target", "Any"), inp("w.when", "when", "Signal"), inp("w.if", "if", "Boolean"), inp("w.value", "value", "Number"), out("w.changed", "changed", "Signal")], { action: "write", mutation: { owner: "jar", field: "j1", type: "Number", way: "becomes", value: 0 } }),
      publish("p", "jar", "a", [["jar", "Jar"]]), publish("q", "jar", "b", [["jar", "Jar"]])],
      wired("on.jar > its.source", "its.beans > is.a", "zero.value > is.b", "is.result > p.when", "on.jar > p.jar", "on.triggered > w.when", "on.jar > w.target", "zero.value > w.value", "w.changed > q.when", "is.result > q.if", "on.jar > q.jar")));
    assert.deepEqual(s.problems(), [null]);
    const said = async (beans: number) => (await s.send({ type: "ev", jar: { $is: "jar", beans } })).types.filter((t) => /had|still/.test(t)).sort();
    assert.deepEqual([await said(3), await said(0)], [["had some", "still counted"], []]);
  } finally { await s.t.app.close(); }
});
