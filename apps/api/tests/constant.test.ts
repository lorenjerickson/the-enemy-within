/** Constant: a value the designer types, as a block, in a condition, a formula and a rule. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { asks, diagram, entity, event, field, handler, handles, mapOf, n, out, plain, publish, start, step, tile, values, wired } from "./drawing.ts";

const at = (from: string, port?: string) => ({ from, ...(port ? { port } : {}) }), typed = (id: string, value: unknown, words = false) => n(id, "constant", [], { value, ...(words ? { words } : {}) });

test("a map's value against a Constant 0: yes above it, no at it, no when it's missing, in any system", async () => {
  for (const [thing, map, kind, all] of [["creature", "speeds", "Gait", ["walk", "swim"]], ["kiln", "heats", "Glaze", ["matte", "clear"]]] as [string, string, string, string[]][]) {
    const s = await start(), Thing = thing[0]!.toUpperCase() + thing.slice(1), key = all[0]!;
    try {
      const model = [values("en", kind, ...all), entity(thing, Thing, [{ ...mapOf("f1", map, ["en", kind], ["", "Integer"]), fieldType: { kind: "map", key: "en", value: { kind: "primitive", name: "Integer" } } } as never,
        event("ev", "began", `who:${Thing}`), event("yes", "allowed", `who:${Thing}`), handles("h", "Begin", thing, "ev")])];
      await s.draw(diagram(model));
      const list = s.sys.enums.find((e: any) => e.name === kind).id, head = [n("m", "read", [at("inputs", "who")], { path: [map] }), n("e", "enum", [], { list }), n("k", "select", [at("e")], { pick: key }), n("l", "lookup", [at("m"), at("k")])];
      const c = await s.make("condition", "Can move", [{ id: "who", name: "who", type: thing }], [...head, typed("zero", 0), n("c", "compare", [at("l"), at("zero")], { op: ">" }), n("result", "result", [at("c")])]);
      assert.deepEqual(c.graph.nodes.filter((x: any) => x.kind === "constant").map((x: any) => x.value), [0], "reads back as a block");
      await s.draw(diagram([...model, handler("on", "h", [["who", Thing]]), asks("q", c), publish("p", thing, "yes", [["who", Thing]])], wired("on.who > q.who", "q.result > p.when", "on.who > p.who")));
      const go = async (held?: object) => (await s.send({ type: "ev", who: { $is: thing, ...(held ? { [map]: held } : {}) } })).types.includes("allowed");
      assert.deepEqual([s.problems(), await go({ [key]: 30 }), await go({ [key]: 0 }), await go({ [all[1]!]: 30 }), await go()], [[null], true, false, false, false]);
    } finally { await s.t.app.close(); }
  }
});

test("each kind of Constant, in a formula and on a rule, comes to what was typed", async () => {
  const s = await start();
  try {
    const DICE = "Dice formula", model = [entity("thing", "Thing", [plain("t1", "weight"), event("ev", "began", "who:Thing"), event("said", "said", `n:Integer, t:Text, y:Boolean, d:${DICE}, fn:Integer, ft:Text, fy:Boolean, fd:${DICE}`), handles("h", "Begin", "thing", "ev")])];
    await s.draw(diagram(model));
    const kinds = [["n", "Integer", -5, { number: -5 }], ["t", "Text", "it's 2", { said: "it's 2" }], ["y", "Boolean", false, { said: false }], ["d", DICE, "1d6 + 2", { dice: "1d6 + 2" }]] as const;
    const made = [];
    for (const [id, , value] of kinds) made.push(await s.make("formula", "Of " + id, [], [typed("v", value, id === "t"), n("result", "result", [at("v")])]));
    assert.deepEqual(made.map((f) => f.output.type), kinds.map((k) => k[1]));
    assert.deepEqual(made.map((f) => { const c = f.graph.nodes.find((x: any) => x.kind === "constant"); return [c.value, !!c.words]; }), kinds.map((k) => [k[2], k[0] === "t"]));
    await s.draw(diagram([...model, handler("on", "h", [["who", "Thing"]]), ...kinds.map(([id, type, , how]) => step("c" + id, "Constant", [out(`c${id}.value`, "value", type)], how)), ...made.map((f, i) => tile("f" + kinds[i]![0], f)),
      publish("p", "thing", "said", kinds.flatMap(([id, type]) => [[id, type], ["f" + id, type]] as [string, string][]))], wired("on.triggered > p.when", ...kinds.flatMap(([id]) => [`c${id}.value > p.${id}`, `f${id}.result > p.f${id}`]))));
    assert.deepEqual(s.problems(), [null]);
    const e = (await s.send({ type: "ev", who: { $is: "thing" } })).events[1];
    assert.deepEqual(kinds.map(([id]) => [e[id], e["f" + id]]), kinds.map((k) => [k[2], k[2]]));
  } finally { await s.t.app.close(); }
});
