/** What 0 means is each system's own: the same number, two systems drawn from nothing, two meanings; and one that says nothing. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "@wanderlust/engine/system/bundles";
import { scratchBundle } from "@wanderlust/engine/system/designer";
import { systemFrom, theSystem } from "../src/system.ts";
import { change, diagram, entity, event, handler, handles, inp, n, out, plain, publish, says, start, step, wired } from "./drawing.ts";

const about: [string, string][] = [["who", "Creature"]], none = { max: 9, current: 0, temporary: 0 };

/** One system: health runs low, and its own condition, rule, field and event say what that is. */
async function drawnAs(word: string, field: string) {
  const s = await start();
  const model = [entity("creature", "Creature", [plain("c1", "vigor"), plain("c2", field, "Boolean"), event("hurt", "was hurt", says(about)), event("then", word, says(about)), handles("r", "What it means", "creature", "hurt")])];
  await s.draw(diagram(model));
  const empty = await s.make("condition", "Nothing left", [{ id: "who", name: "who", type: "creature" }], [n("v", "read", [{ from: "inputs", port: "who" }], { path: ["vigor"] }), n("low", "compare", [{ from: "v" }, { value: 0 }], { op: "<=" }), n("result", "result", [{ from: "low" }])]);
  await s.draw(diagram([...model, handler("on", "r", about), step("none", "Condition", [inp("none.who", "who", "Creature"), out("none.result", "result", "Boolean")], { condition: empty.id }),
    change("set", { owner: "creature", field: "c2", type: "Boolean", way: "becomes", value: true }), publish("say", "creature", "then", about)],
    wired("on.who > none.who", "on.triggered > set.when", "on.who > set.target", "none.result > set.if", "set.changed > say.when", "on.who > say.who")));
  assert.deepEqual(s.problems(), [null]);
  return s;
}

test("0 is unconscious in one system and dead in another, by their own drawn rules", async () => {
  for (const [word, field] of [["fell unconscious", "unconscious"], ["died", "dead"]] as const) {
    const s = await drawnAs(word, field);
    try {
      const at = async (vigor: number) => { const who: Record<string, unknown> = { name: "Ash", vigor, [field]: false }; return [(await s.send({ type: "hurt", who })).types, who[field]]; };
      assert.deepEqual(await at(1), [["was hurt"], false]);
      assert.deepEqual(await at(0), [["was hurt", "ValueChanged", word], true]);
      assert.deepEqual(s.sys.vocabulary.blocks.filter((b: any) => b.fn === "alive"), [], "and no such fact is offered");
    } finally { await s.t.app.close(); }
  }
});

test("a system that says nothing about 0 has nobody down, and the shipped one still does", async () => {
  const bundle = scratchBundle("mine", "Mine", (turnOfTheCentury as unknown as { system: { requiresPlatform: unknown } }).system.requiresPlatform);
  assert.equal(systemFrom(bundle).isDown(none), false);
  assert.deepEqual([0, 1].map((current) => theSystem.isDown({ ...none, current })), [true, false]);
});
