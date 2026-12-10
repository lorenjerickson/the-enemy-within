import { test } from "node:test";
import assert from "node:assert/strict";
import { forPlayers, interactablesNear, type MapTrigger } from "../src/triggers.ts";

const lever = (t: Partial<MapTrigger> = {}): MapTrigger => ({ id: 1, name: "Lever", area: { shape: "rect", x: 5, y: 5, w: 1, h: 1 }, firesWhen: [], who: "", often: "each", outcomes: [], firedFor: [], interact: true, visibility: "gm", findDc: 14, found: false, ...t });

test("interactable triggers within reach, for whom and as often as they allow", () => {
  assert.deepEqual(interactablesNear([lever()], 9, "party", { x: 4.5, y: 5.5 }, 1.5), [{ id: 1, name: "Lever" }]);
  assert.deepEqual(interactablesNear([lever()], 9, "party", { x: 1.5, y: 5.5 }, 1.5), [], "too far");
  assert.deepEqual(interactablesNear([lever({ interact: false })], 9, "party", { x: 4.5, y: 5.5 }, 1.5), [], "not interactable");
  assert.deepEqual(interactablesNear([lever({ often: "once", firedFor: [2] })], 9, "party", { x: 4.5, y: 5.5 }, 1.5), [], "spent");
  assert.deepEqual(interactablesNear([lever({ who: "hostile" })], 9, "party", { x: 4.5, y: 5.5 }, 1.5), [], "not for the party");
});

test("players get a trigger without what it does or whom it has fired for", () => {
  const seen = forPlayers(lever({ outcomes: [{ kind: "stop" }], firedFor: [3, 4] }));
  assert.deepEqual([seen.name, seen.outcomes, seen.firedFor], ["Lever", [], []]);
});
