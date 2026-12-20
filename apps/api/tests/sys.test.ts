/** SYS2: the API answers what the screens need of the game system, from its bundle. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { SystemSummary } from "@wanderlust/contracts";
import { setUp } from "./helpers.ts";
import { theSystem } from "../src/system.ts";

test("GET /system: the system's name, attributes in order and skills, for anyone signed in", async () => {
  const { app, token, call } = await setUp();
  try {
    assert.equal((await call("/system")).status, 401);
    const r = await call("/system", await token("email|1", "loren@example.test"));
    assert.equal(r.status, 200);
    const s = SystemSummary.parse(r.body);
    assert.equal(s.id, "turn-of-the-century");
    assert.deepEqual(s.attributes, ["might", "intellect", "wisdom", "charisma", "fortitude", "sanity", "agility"]);
    assert.ok(s.skillsByAttribute.agility.includes("stealth"));
  } finally {
    await app.close();
  }
});

test("a check's bonus comes from the system: a skill takes the best of its attributes", () => {
  assert.equal(theSystem.checkBonus({ intellect: 14, fortitude: 8 }, "skill:medicine"), 2, "medicine: intellect or fortitude");
  assert.equal(theSystem.checkBonus({ fortitude: 18 }, "skill:medicine"), 4);
  assert.equal(theSystem.checkBonus({}, "attribute:might"), 0, "a missing score counts as 10");
  assert.equal(theSystem.checkBonus({ agility: 7 }, "attribute:agility"), -2);
  assert.equal(theSystem.checkBonus({ agility: 18 }, "skill:no-such-skill"), 0);
  assert.equal(theSystem.checkBonus({ agility: 18 }, "luck"), 0);
});

test("health from the system: changes, down, and a reason for a bad amount", () => {
  const h = { max: 20, current: 6, temporary: 3 };
  assert.deepEqual(theSystem.changeHealth(h, "damage", 5), { current: 4, temporary: 0 });
  assert.deepEqual(theSystem.changeHealth(h, "heal", 50), { current: 20, temporary: 3 });
  assert.deepEqual(theSystem.changeHealth(h, "temporary", 2), { current: 6, temporary: 2 });
  assert.deepEqual(theSystem.changeHealth(h, "restore", 0), { current: 20, temporary: 3 });
  assert.equal(theSystem.changeHealth(h, "damage", -1), "Give a whole number, 0 or more.");
  assert.equal(theSystem.isDown({ max: 20, current: 0, temporary: 0 }), true);
  assert.equal(theSystem.isDown(h), false);
});
