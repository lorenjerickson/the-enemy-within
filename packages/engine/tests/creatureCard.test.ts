import { test } from "node:test";
import assert from "node:assert/strict";
import { creatureLine, creatureProblems } from "../src/creatureCard.ts";

const still = { value: 0, dist: "ft", per: "s" } as const;
const movement = { walking: { value: 5, dist: "ft", per: "s" }, running: still, swimming: { value: 2, dist: "ft", per: "s" }, climbing: still, crawling: still, jumping: still, flying: still } as const;

test("a creature's line: type, height, health, how it moves, what it always has, its actions", () => {
  const rat = { type: "beast", height: 0.3, health: "1d4", movement, effects: [{ effect: { name: "Keen nose" } }], actions: [{ action: { name: "Bite" } }] };
  assert.equal(creatureLine(rat), "Beast, 0.3 m. Health 1d4. Walks 5 ft/s, swims 2 ft/s. Always: Keen nose. Actions: Bite.");
  const stone = { ...rat, type: "elemental", movement: { ...movement, walking: still, swimming: still }, effects: [], actions: [] };
  assert.equal(creatureLine(stone), "Elemental, 0.3 m. Health 1d4. Can't move.");
});

test("health must be dice", () => {
  assert.deepEqual(creatureProblems({ health: "2d8+4" }), []);
  assert.deepEqual(creatureProblems({ health: "lots" }), [`the health "lots" isn't dice (like 2d8+4)`]);
});
