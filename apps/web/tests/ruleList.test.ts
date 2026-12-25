import assert from "node:assert/strict";
import { test } from "node:test";
import { example } from "../lib/diagram.ts";
import { findRules, listRules } from "../lib/rule-list.ts";

const system = { rules: [
  { id: "attack.stands", name: "Attack stands", written: false, when: [{ entity: "Creature", event: "attack is rolled" }] },
  { id: "mine.harm", name: "Harm past Nerve", written: true, when: [{ entity: "Creature", event: "damage is dealt" }] },
  { id: "aura.listen", name: "Aura listen", written: false, when: [{ entity: "Platform", event: "token is moved" }, { entity: "Platform", event: "time is reached" }] },
  { id: "twin", name: "Activate trap", written: false, when: [{ entity: "Pressure plate", event: "Plate pressed" }] },
] };

test("every rule is listed once by its name and the entity events that trigger it", () => {
  const doc = example(), before = JSON.stringify(doc);
  const rules = listRules(doc, system, "/systems/s");
  assert.deepEqual(rules.map((r) => [r.name, ...r.when]), [
    ["Activate trap", "Pressure plate · Plate pressed"],
    ["Attack stands", "Creature · attack is rolled"],
    ["Aura listen", "Platform · token is moved", "Platform · time is reached"],
    ["Harm past Nerve", "Creature · damage is dealt"],
    ["Resolve gas exposure", "Encounter · Round started"],
  ]);
  assert.equal(rules[0].id, doc.cards.find((c) => c.name === "Activate trap")!.id);
  assert.equal(rules[3].href, "/systems/s/rules/mine.harm");
  assert.equal(JSON.stringify(doc), before);
});

test("rules are found by name or by event", () => {
  const rules = listRules(example(), system, "");
  const names = (q: string) => findRules(rules, q).map((r) => r.name);
  assert.deepEqual(names(" GAS "), ["Resolve gas exposure"]);
  assert.deepEqual(names("damage is"), ["Harm past Nerve"]);
  assert.deepEqual(names("time is reached"), ["Aura listen"]);
  assert.equal(names("").length, 5);
  assert.deepEqual(names("nothing"), []);
});
