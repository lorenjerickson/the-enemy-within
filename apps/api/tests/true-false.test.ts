/** True and false: a step that gives one yes or no gives the opposite too. Exactly one of them happens, whatever the other one does. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { type Drawn, asks, change, diagram, each, entity, event, handler, handles, inp, isa, link, listOf, n, number, out, plain, publish, read, start, step, tile, wired } from "./drawing.ts";

const YES_NO = (id: string) => [out(id + ".result", "result", "Boolean"), out(id + ".false", "false", "Boolean")];
const at = (from: string, port?: string) => ({ from, ...(port ? { port } : {}) });
type Case = [string, Drawn[], string[], string];

test("whatever gives the yes or no, one of its two events is published and never both, also when what's asked about isn't there", async () => {
  const s = await start();
  try {
    const model = [entity("cat", "Cat", [plain("c1", "lives"), link("c2", "friend", "cat", "Cat"), listOf("c3", "friends", "cat", "Cat"), event("ev", "met", "who:Cat"), event("yes", "allowed", "who:Cat"), event("no", "refused", "who:Cat"), handles("h", "Meet", "cat", "ev")]), entity("lion", "Lion", [], { kindOf: "cat" })];
    await s.draw(diagram(model));
    const inputs = [{ id: "who", name: "who", type: "cat" }];
    const lives = [n("l", "read", [at("inputs", "who")], { path: ["lives"] }), n("five", "constant", [], { value: 5 }), n("c", "compare", [at("l"), at("five")], { op: ">=" }), n("result", "result", [at("c")])];
    const some = await s.make("condition", "Is lively", inputs, lives), formula = await s.make("formula", "Liveliness", inputs, lives);
    assert.equal(formula.output.type, "Boolean");
    const LIVES: [string, string, object] = ["lives", "Number", { root: "cat", owner: "cat", field: "c1" }];
    const gt = step("gt", "Greater than", [inp("gt.a", "first", "Number"), inp("gt.b", "second", "Number"), out("gt.result", "result", "Boolean"), out("gt.x", "first", "Number"), out("gt.y", "second", "Number"), out("gt.false", "false", "Boolean")], { inclusive: true });
    const its = read("its", "Cat", LIVES, ["friend", "Cat", { root: "cat", owner: "cat", field: "c2" }], ["friends", "Cat[]", { root: "cat", owner: "cat", field: "c3" }]);
    const base = ["on.who > its.source"], cmp = [gt, number("five", 5), its], compared = [...base, "its.lives > gt.a", "five.value > gt.b"];
    const ends = (called: string): Case => [called, [gt, number("five", 5), its, each("e", "Cat"), read("one", "Cat", LIVES), step("t", called, [inp("t.item", "item", "Any"), inp("t.condition", "condition", "Boolean"), ...YES_NO("t")])],
      [...base, "its.friends > e.collection", "e.current > one.source", "one.lives > gt.a", "five.value > gt.b", "gt.result > t.condition", "e.current > t.item"], "t.result"];
    const tests = (called: string): Case => [called, [...cmp, step("t", called, [inp("t.1", "test 1", "Boolean"), ...YES_NO("t")])], [...compared, "gt.result > t.1"], "t.result"];
    const cat = (more: object = {}) => ({ $is: "cat", ...more }), lively = cat({ lives: 9 }), tie = cat({ lives: 5 }), weak = cat({ lives: 1 }), blank = cat();
    const CASES: [Case, [object, boolean][]][] = [
      [["Greater than", cmp, compared, "gt.result"], [[lively, true], [tie, true], [weak, false], [blank, false]]],
      [tests("All of"), [[lively, true], [weak, false], [blank, false]]],
      [tests("At least one of"), [[lively, true], [weak, false], [blank, false]]],
      [tests("None of"), [[lively, false], [weak, true], [blank, true]]],
      [["Condition", [asks("q", some)], ["on.who > q.who"], "q.result"], [[lively, true], [tie, true], [weak, false], [blank, false]]],
      [["Formula", [tile("q", formula)], ["on.who > q.who"], "q.result"], [[lively, true], [weak, false], [blank, false]]],
      [["Is a", [isa("q", "lion", "Lion")], ["on.who > q.thing"], "q.is"], [[{ $is: "lion" }, true], [blank, false]]],
      [["Is a, of what may not be there", [its, isa("q", "lion", "Lion")], [...base, "its.friend > q.thing"], "q.is"], [[cat({ friend: { $is: "lion" } }), true], [cat({ friend: blank }), false], [blank, false]]],
      [["Is set", [its, step("q", "Is set", [inp("q.value", "value", "Any"), out("q.v", "value", "Number"), out("q.set", "is set", "Boolean"), out("q.false", "false", "Boolean")])], [...base, "its.lives > q.value"], "q.set"], [[lively, true], [cat({ lives: 0 }), true], [blank, false]]],
      [ends("At least one item"), [[cat({ friends: [weak, tie] }), true], [cat({ friends: [weak] }), false], [blank, false]]],
      [ends("Every item"), [[cat({ friends: [weak, tie] }), false], [cat({ friends: [tie] }), true]]],
      [ends("No item"), [[cat({ friends: [weak, tie] }), false], [cat({ friends: [weak] }), true]]],
    ];
    const on = handler("on", "h", [["who", "Cat"]]), allow = publish("p1", "cat", "yes", [["who", "Cat"]]), refuse = publish("p2", "cat", "no", [["who", "Cat"]]);
    for (const [[called, cards, wires, yes], runs] of CASES) {
      const no = yes.split(".")[0] + ".false";
      await s.draw(diagram([...model, on, ...cards, allow, refuse], wired("on.who > p1.who", "on.who > p2.who", ...wires, `${yes} > p1.when`, `${no} > p2.when`)));
      assert.deepEqual(s.problems(), [null], called);
      for (const [who, want] of runs) {
        const { types } = await s.send({ type: "ev", who });
        assert.deepEqual([types.includes("allowed"), types.includes("refused")], [want, !want], `${called}: ${JSON.stringify(who)}`);
      }
      // False on its own, with nothing on true.
      await s.draw(diagram([...model, on, ...cards, refuse], wired("on.who > p2.who", ...wires, `${no} > p2.when`)));
      for (const [who, want] of runs) assert.equal((await s.send({ type: "ev", who })).types.includes("refused"), !want, `${called}, false alone: ${JSON.stringify(who)}`);
    }
    // What true does can't make false happen too: here it takes the lives that made it true.
    for (const [cards, wires, id] of [[cmp, compared, "gt"], [[asks("q", some)], ["on.who > q.who"], "q"], [[tile("q", formula)], ["on.who > q.who"], "q"]] as [Drawn[], string[], string][]) {
      await s.draw(diagram([...model, on, ...cards, change("take", { owner: "cat", field: "c1", type: "Number", way: "lose", value: 8 }), allow, refuse],
        wired("on.who > p1.who", "on.who > p2.who", ...wires, `${id}.result > take.when`, "on.who > take.target", "take.changed > p1.when", `${id}.false > p2.when`)));
      assert.deepEqual(s.problems(), [null]);
      const { types } = await s.send({ type: "ev", who: cat({ id: "k", lives: 9 }) });
      assert.deepEqual([types.includes("allowed"), types.includes("refused")], [true, false], `${id}: ${types}`);
    }
  } finally { await s.t.app.close(); }
});
