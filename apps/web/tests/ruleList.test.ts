import assert from "node:assert/strict";
import { test } from "node:test";
import { example } from "../lib/diagram.ts";
import { findRules, listRules } from "../lib/rule-list.ts";

test("every rule is listed once by its name and the event that sets it off", () => {
  const doc = example(), before = JSON.stringify(doc);
  const rules = listRules(doc);
  assert.deepEqual(rules.map((r) => [r.name, ...r.when]), [
    ["Activate trap", "Pressure plate · Plate pressed"],
    ["Resolve gas exposure", "Encounter · Round started"],
  ]);
  assert.equal(rules[0].id, doc.cards.find((c) => c.name === "Activate trap")!.id);
  assert.equal(JSON.stringify(doc), before);
});

test("rules are found by name or by event", () => {
  const names = (q: string) => findRules(listRules(example()), q).map((r) => r.name);
  assert.deepEqual(names(" GAS "), ["Resolve gas exposure"]);
  assert.deepEqual(names("plate pressed"), ["Activate trap"]);
  assert.equal(names("").length, 2);
  assert.deepEqual(names("nothing"), []);
});
