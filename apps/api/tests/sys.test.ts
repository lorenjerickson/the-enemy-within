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
  assert.deepEqual(theSystem.changeHealth(h, "damage", 5), { current: 4, temporary: 0, said: [] });
  assert.deepEqual(theSystem.changeHealth(h, "heal", 50), { current: 20, temporary: 3, said: [] });
  assert.deepEqual(theSystem.changeHealth(h, "temporary", 2), { current: 6, temporary: 2, said: [] });
  assert.deepEqual(theSystem.changeHealth(h, "restore", 0), { current: 20, temporary: 3, said: [] });
  assert.equal(theSystem.changeHealth(h, "damage", -1), "Give a whole number, 0 or more.");
  assert.equal(theSystem.isDown({ max: 20, current: 0, temporary: 0 }), true);
  assert.equal(theSystem.isDown(h), false);
});

test("SYS3: speeds, the walking pace, what blocks a walk and what holds one, from the system", () => {
  assert.deepEqual(theSystem.speeds(undefined), { walking: 5, running: 10, swimming: 0 }, "no movement set: the defaults");
  const m = { walking: { value: 30, dist: "ft", per: "round" }, swimming: { value: 2, dist: "m", per: "s" } };
  assert.deepEqual(theSystem.speeds(m), { walking: 5, running: 0, swimming: 2 * 3.28084 }, "movement set: a speed it doesn't list is 0");
  assert.equal(theSystem.walkingPace(m), 5);
  assert.equal(theSystem.walkingPace({ walking: { value: 0, dist: "ft", per: "s" } }), 5, "a walk still plays out");
  assert.equal(theSystem.walkingPace({ walking: { value: 60, dist: "ft", per: "min" } }), 1);
  const dry = { walking: 5, running: 10, swimming: 0 }, wet = { ...dry, swimming: 3 };
  assert.equal(theSystem.blocksWalking(["impassable"], wet), true);
  assert.equal(theSystem.blocksWalking(["deep"], dry), true);
  assert.equal(theSystem.blocksWalking(["deep"], wet), false);
  assert.equal(theSystem.blocksWalking(["difficult", "frozen"], dry), false);
  assert.equal(theSystem.blocksWalking(undefined, dry), false);
  assert.equal(theSystem.zoneStops("trigger", { steps: [{ do: "say" }, { do: "stop" }] }), true);
  assert.equal(theSystem.zoneStops("trigger", { steps: [{ do: "say" }] }), false);
  assert.equal(theSystem.zoneStops("hazard", { stops: true }), true);
  assert.equal(theSystem.zoneStops("hazard", {}), false);
  assert.equal(theSystem.zoneOnce("trigger", {}), true);
  assert.equal(theSystem.zoneOnce("hazard", {}), false);
  assert.equal(theSystem.zoneOnce("trigger", { once: false }), false);
  assert.deepEqual(theSystem.walkWords(), { cantMove: "You can't move", cantRun: "You can't run" });
});

test("SYS3: sight rays reach the map's far corner, with no system limit", async () => {
  const { rayFeet } = await import("../src/f6b.sight.ts");
  assert.equal(rayFeet({ width: 300, height: 400 }, []), 500, "a saved map size: its diagonal");
  assert.equal(rayFeet({ width: 6000, height: 8000 }, []), 10000, "past today's 2,500 ft on a big map");
  assert.equal(Math.round(rayFeet(null, [])), 141, "no size saved, nothing on it: the 100 ft square");
  assert.equal(rayFeet(null, [{ x: -50, y: 0 }, { x: 250, y: 400 }]), 500, "no size saved: past everything on the level");
});
