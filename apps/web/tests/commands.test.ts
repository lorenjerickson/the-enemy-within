import { test } from "node:test";
import assert from "node:assert/strict";
import { Diagram } from "@wanderlust/contracts";
import { scratchBundle } from "@wanderlust/engine/system/designer";
import { withDiagram } from "@wanderlust/engine/system/enums";
import { drawnRules } from "@wanderlust/engine/system/rule-graph";
import { commandUsers, entity, implement, prune, outputName, renameCard, renameEvent, row, rulesView, shownOutputs, setCommand, setParts, setPublish, step, stopHandling, withFalse, withHandled, type Card } from "../lib/diagram";
import { listRules } from "../lib/rule-list";

/** Drawn as a designer would: a game with a command that makes a round, keeps it and says so, and another that gives the first. */
function drawn() {
  const doc = { version: 1, cards: [{ ...entity("User", 0, 0), app: "user" }], wires: [] } as unknown as Diagram;
  const round = entity("Round", 0, 0, [{ ...row("Fields", "number", "Number"), fieldType: { kind: "primitive", name: "Number" } } as never]);
  const go = row("Commands", "Start", "number:Number"), again = row("Commands", "Again", ""), said = row("Publishes", "started", "round:Round");
  const game = entity("Game", 400, 0, [go, again, said]);
  doc.cards.push(round, game);
  const does = implement(doc, game, go), make = step("Create", 0, 0), tell = step("Publish event", 0, 0), no = step("Refuse", 0, 0);
  doc.cards.push(make, tell, no);
  make.isa = round.id; prune(doc);
  setPublish(doc, tell, game, said);
  return { doc, round, game, go, again, does, make, tell, no };
}
const at = (c: Card, group: string, name: string) => c.rows.find((r) => r.group === group && r.name === name)!;
const link = (doc: Diagram, from: Card, out: string, to: Card, into: string) => { const a = at(from, "Outputs", out), b = at(to, "Inputs", into); doc.wires.push({ id: a.id + b.id, source: from.id, sourceHandle: a.id, target: to.id, targetHandle: b.id }); };
const problems = (doc: Diagram) => drawnRules((withDiagram({ ...scratchBundle("t", "T", { functions: {} } as never, "imperial"), diagram: { version: 1, cards: [], wires: [] } } as never, doc) as { bundle: object }).bundle).map((r) => ("problem" in r ? r.problem.words : "runs"));

test("what a command does starts with who gives it, what it's given to and what it carries, and runs", () => {
  const { doc, does, make, tell, round } = drawn();
  assert.deepEqual(does.rows.map((r) => r.name + ":" + r.type), ["command:Command", "available when:Boolean", "player:User", "self:Game", "number:Number", "triggered:Signal"]);
  assert.deepEqual(make.rows.map((r) => r.name + ":" + r.type), ["number:Number", "created:Round"]);
  link(doc, does, "number", make, "number"); link(doc, make, "created", tell, "round"); link(doc, does, "triggered", tell, "when");
  doc.cards = doc.cards.filter((c) => c.operation !== "Refuse");
  assert.equal(Diagram.safeParse(doc).success, true);
  assert.deepEqual(problems(doc), ["runs"]);
  // A field added to what it makes is a new input; the wire already there stays.
  const kept = doc.wires.length;
  round.rows.push({ ...row("Fields", "note", "Text"), fieldType: { kind: "primitive", name: "Text" } } as never); prune(doc);
  assert.deepEqual([make.rows.map((r) => r.name), doc.wires.length], [["number", "note", "created"], kept]);
});
test("a command that changes takes what does it and what gives it along, with their wires", () => {
  const { doc, game, go, again, does } = drawn(), other = implement(doc, game, again), give = step("Give command", 0, 0);
  doc.cards.push(give);
  setCommand(doc, give, game, go);
  link(doc, other, "self", give, "to"); link(doc, other, "triggered", give, "when");
  assert.deepEqual(give.rows.map((r) => r.name + ":" + r.type), ["when:Signal", "if:Boolean", "to:Game", "number:Number", "done:Signal"]);
  assert.deepEqual(commandUsers(doc, go.id), ["Again"]);
  const wires = doc.wires.length, self = at(does, "Outputs", "self").id;
  setParts(doc, go, [{ name: "round number", type: "Number" }, { name: "why", type: "Text" }]); renameEvent(doc, go, "Begin"); renameCard(doc, game, "Match"); prune(doc);
  assert.deepEqual([does.name, give.name, at(does, "Outputs", "self").id === self, at(give, "Inputs", "to").type, doc.wires.length], ["Begin", "Begin", true, "Match", wires]);
  assert.deepEqual([does, give].map((c) => c.rows.filter((r) => ["round number", "why"].includes(r.name)).length), [2, 2]);
  assert.equal(does.rows.at(-1)!.name, "triggered");
});
test("it's in the list of rules, opens on its own with its entity, and goes with the command", () => {
  const { doc, game, go, does } = drawn();
  assert.deepEqual(listRules(doc, { rules: [] }, "").map((r) => [r.name, r.when]), [["Start", ["Game · command"]]]);
  const view = rulesView(doc, does.id);
  assert.deepEqual([view.focused, view.cards.some((c) => c.id === game.id), view.wires.some((w) => w.source === w.target)], [true, true, false]);
  stopHandling(doc, go.id);
  assert.deepEqual([doc.cards.some((c) => c.rule), game.rows.some((r) => r.id === go.id)], [false, false]);
});
test("a Publish event drawn before gets “when handled”, once and always the same", () => {
  const { doc, tell } = drawn();
  tell.rows = tell.rows.filter((r) => r.name !== "when handled");
  const first = withHandled(doc), second = withHandled(doc);
  assert.deepEqual(first, second); assert.equal(withHandled(first), first);
  assert.equal(first.cards.find((c) => c.id === tell.id)!.rows.at(-1)!.name, "when handled");
});

test("a step that gives one yes or no gives the opposite too: one drawn before gets it, once and always the same, and what's connected stays on true", () => {
  const steps = ["Greater than", "Equal to", "In", "All of", "None of", "Every item", "Is a", "Is set"].map((o) => step(o, 0, 0)), others = ["First match", "Use a default", "If / else", "Calculate"].map((o) => step(o, 0, 0));
  for (const c of steps) assert.deepEqual(shownOutputs(c).map((r) => outputName(c, r)).filter((x) => ["true", "false"].includes(x)), ["true", "false"], c.operation);
  assert.deepEqual(shownOutputs(steps[0]!).map((r) => outputName(steps[0], r)), ["true", "false", "first", "second"]);
  for (const c of others) assert.ok(!c.rows.some((r) => r.name === "false"), c.operation);
  const before = [...steps, ...others].map((c) => ({ ...c, rows: c.rows.filter((r) => r.name !== "false") })), doc = { version: 1 as const, cards: before, wires: [] };
  const now = withFalse(doc);
  assert.deepEqual(now, withFalse(doc)); assert.equal(withFalse(now), now);
  assert.deepEqual(now.cards.map((c) => c.rows.length), [...steps, ...others].map((c) => c.rows.length));
  now.cards.forEach((c, i) => assert.deepEqual(c.rows.slice(0, before[i]!.rows.length), before[i]!.rows));
});
