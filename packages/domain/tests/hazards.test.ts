import { test } from "node:test";
import assert from "node:assert/strict";
import { Hazard, HazardState, MapTrigger, TriggerOutcome } from "../src/index.ts";

const pit = { id: 1, owner: { kind: "world", worldId: 1 }, name: "Spike pit", place: { locationId: 1, levelId: 2, area: { shape: "rect", origin: { x: 3.5, y: 0.5 }, dir: 0, size: 0.5, w: 1, h: 1 } },
  ends: 1e9, activation: "dormant", activatedBy: ["enter"], damage: "2d6", damageType: "piercing", save: "agility", dc: 12, half: true, effectsWhenEnds: "ends", visibility: "hidden", look: "fog", noLook: true };

test("hazards: defaults filled in; a hazard's place is one value; its state in a campaign apart; a trigger and its outcomes", () => {
  const h = Hazard.parse(pit);
  assert.deepEqual([h.often, h.fires, h.lingers, h.findDc, h.traits], ["always", ["end"], false, 14, []]);
  assert.equal(Hazard.safeParse({ ...pit, place: { levelId: 2, area: pit.place.area } }).success, false, "a place names its location");
  assert.equal(Hazard.safeParse({ ...pit, traits: ["slippery"] }).success, false, "only the traits there are");
  const s = HazardState.parse({ campaignId: 1, hazardId: 1, deactivated: false, found: true, activatedOn: [9], seenBy: [4], activeUntil: null, spent: false, traits: [], whenHeld: {} });
  assert.deepEqual(s.activatedOn, [9]);
  assert.equal(TriggerOutcome.parse({ kind: "hazard", hazard: 1, to: "activate" }).kind, "hazard");
  assert.equal(TriggerOutcome.safeParse({ kind: "hazard", hazard: 1, to: "set off" }).success, false, "activate, not set off");
  assert.equal(MapTrigger.parse({ id: 2, name: "Pressure plate", place: pit.place, firesWhen: ["enter"], who: "", often: "always", outcomes: [{ kind: "hazard", hazard: 1, to: "activate" }], interact: false, visibility: "hidden", findDc: 15 }).findDc, 15);
});
