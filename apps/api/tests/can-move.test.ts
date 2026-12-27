import assert from "node:assert/strict";
import test from "node:test";
import { asks, diagram, entity, event, field, handler, handles, mapOf, n, onlyIf, publish, start, values, wired } from "./drawing.ts";

test("a condition on a rule, from a map and a Constant 0, lets what follows happen only when it's yes", async () => {
  const s = await start();
  try {
    const speeds = { ...mapOf("m1", "speeds", ["way", "Way"], ["way", "Integer"]), type: "Map of Way to Integer", fieldType: { kind: "map", key: "way", value: { kind: "primitive", name: "Integer" } } };
    const model = [values("way", "Way", "walk", "swim"), entity("gait", "Gait", [speeds as never]), entity("beast", "Beast", [field("b1", "gait", "Gait", { kind: "entity", id: "gait" }), event("ev", "set off", "who:Beast"), event("a", "through when", "who:Beast"), event("b", "through only if", "who:Beast"), handles("h", "Set off", "beast", "ev")])];
    await s.draw(diagram(model));
    const list = s.sys.vocabulary.enums.find((e: any) => e.name === "Way").id, at = (from: string, port?: string) => ({ from, ...(port ? { port } : {}) });
    const can = await s.make("condition", "Can move", [{ id: "who", name: "who", type: "beast" }], [n("g", "read", [at("inputs", "who")], { path: ["gait"] }), n("s", "read", [at("g")], { path: ["speeds"] }), n("e", "enum", [], { list }), n("w", "select", [at("e")], { pick: "walk" }),
      n("l", "lookup", [at("s"), at("w")]), n("z", "constant", [], { value: 0 }), n("c", "compare", [at("l"), at("z")], { op: ">" }), n("result", "result", [at("c")])]);
    await s.draw(diagram([...model, handler("on", "h", [["who", "Beast"]]), asks("q", can), onlyIf("gate"), publish("p", "beast", "a", [["who", "Beast"]]), publish("r", "beast", "b", [["who", "Beast"]])],
      wired("on.who > q.who", "q.result > p.when", "on.who > p.who", "on.triggered > gate.when", "q.result > gate.if", "gate.yes > r.when", "on.who > r.who")));
    assert.deepEqual(s.problems(), [null]);
    const go = async (speeds?: object) => (await s.send({ type: "ev", who: { $is: "beast", gait: { $is: "gait", ...(speeds ? { speeds } : {}) } } })).types.slice(1).sort();
    assert.deepEqual([await go({ walk: 30 }), await go({ walk: 0 }), await go({ swim: 30 }), await go()], [["through only if", "through when"], [], [], []]);
  } finally { await s.t.app.close(); }
});
