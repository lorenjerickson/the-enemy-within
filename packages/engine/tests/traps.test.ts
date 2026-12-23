import { test } from "node:test";
import assert from "node:assert/strict";
import { mayFire, describeTrapArea, distanceToTrap, entersTrap, inTrap, firedByStep, firedWhereStanding, type Trap, type TrapArea } from "../src/traps.ts";

// G1: in feet, at the size drawn.
const pit: TrapArea = { shape: "rect", x: 15, y: 0, w: 5, h: 5 }; // 5 ft across, from 15 ft
const plate: TrapArea = { shape: "circle", x: 27.5, y: 27.5, r: 2 }; // a small plate, 4 ft across
const wire: TrapArea = { shape: "line", x1: 30, y1: -10, x2: 30, y2: 10 }; // across a corridor at x = 30 ft
const c = (i: number, j: number) => ({ x: i * 5 + 2.5, y: j * 5 + 2.5 }); // a token's centre, on 5 ft spacing

const trap = (area: TrapArea, t: Partial<Trap> = {}): Trap => ({
  id: 1, name: "Trap", area, firesWhen: ["enter"], who: "", often: "once", damage: "2d6", damageType: "piercing", saveAttr: "agility", saveDc: 12, saveHalf: true,
  effects: [], stops: true, findDc: 14, found: false, firedFor: [], ...t,
});

test("inside a circle, a rectangle, or standing on a tripwire", () => {
  assert.ok(inTrap(pit, c(3, 0)));
  assert.ok(!inTrap(pit, c(4, 0)));
  assert.ok(inTrap(plate, c(5, 5)));
  assert.ok(!inTrap(plate, c(5, 6)));
  assert.ok(inTrap(wire, { x: 31, y: 0 }), "within 1.25 ft of a tripwire is on it");
  assert.ok(!inTrap(wire, c(6, 0)), "2.5 ft from it isn't");
});

test("coming in: stepping onto it, passing through a small one, crossing a tripwire; starting inside doesn't count", () => {
  assert.ok(entersTrap(pit, c(2, 0), c(3, 0)));
  assert.ok(!entersTrap(pit, c(3, 0), c(4, 0)), "leaving isn't coming in");
  assert.ok(entersTrap(plate, c(4, 5), c(6, 5)), "a 10 ft step right over it");
  assert.ok(!entersTrap(plate, c(4, 4), c(6, 4)), "passing beside it");
  assert.ok(entersTrap(wire, c(5, 0), c(6, 0)), "crossing the wire");
  assert.ok(!entersTrap(wire, c(4, 0), c(5, 0)));
});

test("who it's for, and how often", () => {
  assert.ok(mayFire(trap(pit), 1, "party"));
  assert.ok(!mayFire(trap(pit, { who: "hostile" }), 1, "party"));
  assert.ok(mayFire(trap(pit, { who: "hostile" }), 2, "hostile"));
  assert.ok(!mayFire(trap(pit, { firedFor: [7] }), 1, "party"), "once: spent by anyone");
  assert.ok(mayFire(trap(pit, { often: "each", firedFor: [7] }), 1, "party"));
  assert.ok(!mayFire(trap(pit, { often: "each", firedFor: [1] }), 1, "party"), "each: not twice on the same creature");
  assert.ok(mayFire(trap(pit, { often: "always", firedFor: [1] }), 1, "party"));
});

test("a step springs the traps it comes into that spring on entering", () => {
  const traps = [trap(pit, { id: 1 }), trap(wire, { id: 2 }), trap(pit, { id: 3, firesWhen: ["end"] }), trap(pit, { id: 4, who: "hostile" })];
  assert.deepEqual(firedByStep(traps, 9, "party", c(2, 0), c(3, 0)).map((t) => t.id), [1]);
  assert.deepEqual(firedByStep(traps, 9, "party", c(5, 0), c(6, 0)).map((t) => t.id), [2]);
  assert.deepEqual(firedByStep(traps, 9, "party", c(0, 5), c(1, 5)), []);
});

test("standing in one at the start of a round, or at the end of a move", () => {
  const traps = [trap(pit, { id: 1, firesWhen: ["start"] }), trap(pit, { id: 2, firesWhen: ["end", "enter"] }), trap(pit, { id: 3 })];
  assert.deepEqual(firedWhereStanding(traps, 9, "party", c(3, 0), "start").map((t) => t.id), [1]);
  assert.deepEqual(firedWhereStanding(traps, 9, "party", c(3, 0), "end").map((t) => t.id), [2]);
  assert.deepEqual(firedWhereStanding(traps, 9, "party", c(4, 0), "end"), []);
});

test("any size: a 7 by 3 ft zone and a 3 ft tripwire work at their drawn edges", () => {
  const odd: TrapArea = { shape: "rect", x: 10, y: 10, w: 7, h: 3 };
  assert.ok(inTrap(odd, { x: 17, y: 13 }) && !inTrap(odd, { x: 17.2, y: 13 }) && !inTrap(odd, { x: 12, y: 13.2 }));
  assert.ok(entersTrap(odd, { x: 12, y: 8 }, { x: 12, y: 11 }), "coming in across its top edge");
  const short: TrapArea = { shape: "line", x1: 5, y1: 0, x2: 5, y2: 3 };
  assert.ok(entersTrap(short, { x: 3, y: 1 }, { x: 7, y: 1 }) && !entersTrap(short, { x: 3, y: 6 }, { x: 7, y: 6 }), "crossing it, not passing beyond its end");
});

test("descriptions in feet", () => {
  assert.equal(describeTrapArea({ shape: "circle", x: 0, y: 0, r: 10 }), "10 ft radius");
  assert.equal(describeTrapArea({ shape: "rect", x: 0, y: 0, w: 15, h: 7.5 }), "15 × 7.5 ft");
  assert.equal(describeTrapArea(wire), "a 20 ft tripwire");
});

test("distance to a trap's edge", () => {
  assert.equal(distanceToTrap(pit, c(3, 0)), 0);
  assert.equal(distanceToTrap(pit, c(5, 0)), 7.5);
  assert.equal(distanceToTrap({ shape: "circle", x: 0, y: 0, r: 5 }, { x: 15, y: 0 }), 10);
  assert.equal(distanceToTrap(wire, { x: 40, y: 0 }), 10);
});
