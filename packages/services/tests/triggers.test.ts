import { test } from "node:test";
import assert from "node:assert/strict";
import type { LevelId, TriggerId } from "@tew/domain";
import { triggersService, type PlacedTrigger, type TriggerRepository } from "../src/triggers.ts";
import { triggersContract } from "../src/contracts/triggers.ts";
import { SINGLE } from "../src/scope.ts";

/** Map triggers in memory: the service's tests run on it, and it keeps the contract like any other. */
export function memoryTriggers(): TriggerRepository {
  const all: PlacedTrigger[] = [];
  let next = 1;
  const find = (id: TriggerId) => all.find((t) => t.id === id);
  const copy = (t: PlacedTrigger) => structuredClone(t);
  return {
    triggers: (_s, levelId) => all.filter((t) => t.levelId === levelId).map(copy),
    trigger: (_s, id) => ((t) => (t ? copy(t) : undefined))(find(id)),
    addTrigger: (_s, levelId, area, name) => {
      const made: PlacedTrigger = { id: next++, levelId, name, area, firesWhen: ["enter"], who: "", often: "once", outcomes: [], firedFor: [], interact: false, visibility: "gm", findDc: 14, found: false };
      all.push(made);
      return made.id as TriggerId;
    },
    saveTrigger: (_s, id, settings) => void Object.assign(find(id)!, structuredClone(settings)),
    removeTrigger: (_s, id) => void all.splice(all.findIndex((t) => t.id === id), 1),
    saveFiredFor: (_s, id, firedFor) => void Object.assign(find(id)!, { firedFor: [...firedFor] }),
    setFound: (_s, id, found) => void Object.assign(find(id)!, { found }),
  };
}

let levels = 0;
triggersContract("memory triggers", memoryTriggers, SINGLE, () => ++levels as LevelId);

test("a trigger remembers whom it fired for once each; re-arming forgets them; it's named Trigger unless named", () => {
  const triggers = triggersService(memoryTriggers());
  const id = triggers.addTrigger(SINGLE, 1 as LevelId, { shape: "rect", x: 0, y: 0, w: 1, h: 1 });
  assert.equal(triggers.trigger(SINGLE, id)?.name, "Trigger");
  triggers.markFired(SINGLE, id, 7);
  triggers.markFired(SINGLE, id, 7);
  triggers.markFired(SINGLE, id, 8);
  assert.deepEqual(triggers.trigger(SINGLE, id)?.firedFor, [7, 8]);
  triggers.rearm(SINGLE, id);
  assert.deepEqual(triggers.trigger(SINGLE, id)?.firedFor, []);
});
