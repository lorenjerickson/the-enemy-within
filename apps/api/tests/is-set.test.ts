/** Is set: a value passed on when there is one, and a yes or no for whether there is one. The same block in a condition and on a rule. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { type Drawn, asks, diagram, entity, event, field, handler, handles, inp, mapOf, n, out, plain, publish, read, start, step, values, wired } from "./drawing.ts";

const isSet = (id: string, type: string): Drawn => step(id, "Is set", [inp(id + ".value", "value", type), out(id + ".given", "value", type), out(id + ".is", "is set", "Boolean")]);
const at = (from: string, port?: string) => ({ from, ...(port ? { port } : {}) });

test("in a condition: a map's value goes to a check, and nothing there to another; zero is something", async () => {
  for (const [thing, map, kind, all] of [["creature", "speeds", "Gait", ["walk", "swim"]], ["kiln", "heats", "Glaze", ["matte", "clear"]]] as [string, string, string, string[]][]) {
    const s = await start(), Thing = thing[0]!.toUpperCase() + thing.slice(1);
    try {
      const model = [values("en", kind, ...all), entity(thing, Thing, [{ ...mapOf("f1", map, ["en", kind], ["", "Integer"]), fieldType: { kind: "map", key: "en", value: { kind: "primitive", name: "Integer" } } } as never, plain("f2", "size"),
        event("ev", "began", `who:${Thing}`), event("yes", "allowed", `who:${Thing}`), handles("h", "Begin", thing, "ev")])];
      await s.draw(diagram(model));
      const list = s.sys.enums.find((e: any) => e.name === kind).id;
      // Fast enough, or under 5, when it says how fast: nothing there is neither; when it doesn't, small enough.
      const c = await s.make("condition", "Is able", [{ id: "who", name: "who", type: thing }], [n("m", "read", [at("inputs", "who")], { path: [map] }), n("e", "enum", [], { list }), n("k", "select", [at("e")], { pick: all[1] }), n("l", "lookup", [at("m"), at("k")]), n("s", "isset", [at("l")]),
        n("z", "read", [at("inputs", "who")], { path: ["size"] }), n("small", "compare", [at("z"), { value: 5 }], { op: "<" }), n("fast", "compare", [at("s"), { value: 20 }], { op: ">=" }), n("not", "none", [at("s", "is")]), n("both", "all", [at("not"), at("small")]), n("slow", "compare", [at("s"), { value: 5 }], { op: "<" }), n("or", "any", [at("fast"), at("slow"), at("both")]), n("result", "result", [at("or")])]);
      const back = c.graph.nodes.filter((x: any) => x.kind === "isset");
      assert.equal(back.length, 1, "reads back as one block");
      await s.draw(diagram([...model, handler("on", "h", [["who", Thing]]), asks("q", c), publish("p", thing, "yes", [["who", Thing]])], wired("on.who > q.who", "q.result > p.when", "on.who > p.who")));
      assert.deepEqual(s.problems(), [null]);
      const go = async (size: number, held?: object) => (await s.send({ type: "ev", who: { $is: thing, size, ...(held ? { [map]: held } : {}) } })).types.includes("allowed");
      const [one, two] = all as [string, string];
      assert.deepEqual([await go(9, { [two]: 30 }), await go(3, { [two]: 10 }), await go(3, { [two]: 0 }), await go(3, { [one]: 30 }), await go(9, { [one]: 30 }), await go(3), await go(9)], [true, false, true, true, false, true, false]);
    } finally { await s.t.app.close(); }
  }
});

test("on a rule: the value and whether it is set lead to different steps; zero is something", async () => {
  const s = await start();
  try {
    const model = [entity("thing", "Thing", [plain("t1", "weight"), event("ev", "began", "thing:Thing"), event("known", "weighed", "thing:Thing, weight:Integer"), event("yes", "has a weight", "thing:Thing"), event("no", "not weighed", "thing:Thing"), handles("h", "Begin", "thing", "ev")])];
    // What turns a no into a yes on a rule today: a condition of one None of.
    await s.draw(diagram(model));
    const not = await s.make("condition", "Is not so", [{ id: "it", name: "it", type: "bool" }], [n("n", "none", [at("inputs", "it")]), n("result", "result", [at("n")])]);
    const steps = [handler("on", "h", [["thing", "Thing"]]), read("its", "Thing", ["weight", "Integer", { root: "thing", owner: "thing", field: "t1" }]), isSet("set", "Integer"), asks("not", not), publish("c", "thing", "yes", [["thing", "Thing"]]), publish("a", "thing", "known", [["thing", "Thing"], ["weight", "Integer"]]), publish("b", "thing", "no", [["thing", "Thing"]])];
    await s.draw(diagram([...model, ...steps], wired("on.thing > its.source", "its.weight > set.value", "on.triggered > a.when", "set.given > a.weight", "set.is > c.when", "on.thing > c.thing", "set.is > not.it", "not.result > b.when", "on.thing > a.thing", "on.thing > b.thing")));
    assert.deepEqual(s.problems(), [null]);
    const run = async (more: object) => (await s.send({ type: "ev", thing: { $is: "thing", ...more } })).types.slice(1).sort();
    assert.deepEqual([await run({ weight: 7 }), await run({ weight: 0 }), await run({}), await run({ weight: null })], [["has a weight", "weighed"], ["has a weight", "weighed"], ["not weighed"], ["not weighed"]]);
  } finally { await s.t.app.close(); }
});
