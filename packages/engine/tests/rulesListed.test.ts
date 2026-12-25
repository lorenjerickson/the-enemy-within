import assert from "node:assert/strict";
import { test } from "node:test";
import { rulesListed } from "../src/system/designer.ts";
import { turnOfTheCentury } from "../src/system/bundles.ts";

test("the system's rules are listed with a readable name and every event that triggers them", () => {
  const rules = rulesListed(turnOfTheCentury as never);
  assert.equal(rules.length, (turnOfTheCentury as unknown as { rules: unknown[] }).rules.length);
  const of = (id: string) => rules.find((r) => r.id === id)!;
  assert.deepEqual(of("attack.stands"), { id: "attack.stands", name: "Attack stands", written: false, when: [{ entity: "Creature", event: "attack is rolled" }] });
  assert.equal(of("area.catch").when.length, 3);
  assert.ok(rules.every((r) => r.name && r.when.every((w) => w.entity && w.event && w.event !== "something")));
});
