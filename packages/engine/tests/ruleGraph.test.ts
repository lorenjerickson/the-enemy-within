/** A rule drawn on the canvas runs as drawn: its scenarios, its drafts, and the system's own rule it stands in for. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import type { Bundle } from "../src/system/interpreter.ts";
import { withDiagram } from "../src/system/enums.ts";
import { drawnRules } from "../src/system/rule-graph.ts";

const port = (id: string, group: string, name: string, type = "", more = {}) => ({ id, group, name, type, ...more });
const card = (id: string, name: string, operation: string, rows: object[], more = {}) => ({ id, name, kind: "step", operation, position: { x: 0, y: 0 }, rows, ...more });
const cards = () => [
  { id: "creature", name: "Creature", kind: "entity", position: { x: 0, y: 0 }, rows: [
    port("changed", "Publishes", "health changed", "subject:character, before:int"), port("down", "Publishes", "went down", "subject:character"),
    port("handles", "Handles", "Going down", "", { ref: "creature", event: "changed" }),
  ] },
  card("when", "Going down", "Handler", [port("subject", "Outputs", "subject", "Creature"), port("triggered", "Outputs", "triggered", "Signal")], { rule: "handles" }),
  card("test", "Is down", "Condition", [port("who", "Inputs", "creature", "Creature"), port("result", "Outputs", "result", "Boolean")], { condition: "isDown" }),
  card("publish", "went down", "Publish event", [port("then", "Inputs", "when", "Signal"), port("if", "Inputs", "if", "Boolean"), port("whom", "Inputs", "subject", "Creature")], { publish: { entity: "creature", event: "down" } }),
];
const wires = [["creature", "handles", "when", "event"], ["when", "triggered", "publish", "then"], ["when", "subject", "publish", "whom"], ["when", "subject", "test", "who"], ["test", "result", "publish", "if"]]
  .map(([source, sourceHandle, target, targetHandle], i) => ({ id: "w" + i, source, sourceHandle, target, targetHandle }));
const drawn = (keep = (_: (typeof wires)[number]) => true) => ({ ...structuredClone(turnOfTheCentury), diagram: { version: 1, cards: cards(), wires: wires.filter(keep) } }) as unknown as Bundle;

test("the drawing becomes the steps the engine runs", () => {
  assert.deepEqual(drawnRules(drawn()), [{ card: "when", name: "Going down", rule: {
    id: "drawn:when", name: "Going down", when: "HealthChanged", inputs: { subject: { kind: "creature" } },
    then: [{ if: "isDown(subject)", emit: "Downed", with: { subject: "subject" } }],
  } }]);
});

test("a drawing that can't run yet is a draft that names the block in the way", () => {
  const stuck = (...without: string[]) => { const [d] = drawnRules(drawn((w) => !without.includes(w.targetHandle!))); return "problem" in d! ? [d.problem.card, d.problem.words] : null; };
  assert.deepEqual(stuck("then"), ["when", "Connect triggered to what the rule does, such as Move Token or Publish Event."]);
  assert.deepEqual(stuck("whom"), ["publish", "went down needs subject."]);
  assert.deepEqual(stuck("who"), ["test", "Is down needs creature."]);
  assert.deepEqual(stuck("if"), ["test", "Nothing in the rule uses Is down."]);
});

test("a drawn rule that runs takes the place of the system's own; a draft doesn't", () => {
  const own = (b: Bundle) => b.rules.filter((r) => (r as { name?: string }).name === "Going down").length;
  const saved = (b: Bundle) => { const r = withDiagram(turnOfTheCentury, (b as unknown as { diagram: never }).diagram); assert.ok(r.ok, JSON.stringify(r)); return r.bundle; };
  assert.equal(own(turnOfTheCentury), 1);
  assert.equal(own(saved(drawn((w) => w.targetHandle !== "whom"))), 1);
  assert.equal(own(saved(drawn())), 0);
});
