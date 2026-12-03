import { test } from "node:test";
import assert from "node:assert/strict";
import type { HazardId, LevelId } from "@tew/domain";
import type { Exposures } from "@tew/engine/exposure";
import { hazardsService, type HazardRepository, type PlacedHazard } from "../src/hazards.ts";
import { hazardsContract } from "../src/contracts/hazards.ts";
import { SINGLE } from "../src/scope.ts";

/** Hazards in memory: the service's tests run on it, and it keeps the contract like any other. */
export function memoryHazards(): HazardRepository {
  let all: PlacedHazard[] = [];
  const exposed = new Map<LevelId, Exposures>();
  let next = 1;
  const copy = (h: PlacedHazard) => structuredClone(h);
  return {
    hazards: (_s, levelId, now) => all.filter((h) => h.levelId === levelId && h.ends > now).map(copy),
    everyHazard: (_s, now) => all.filter((h) => h.ends > now).map(copy),
    hazard: (_s, id) => ((h) => (h ? copy(h) : undefined))(all.find((h) => h.id === id)),
    addHazard: (_s, levelId, f) => { const made = { ...structuredClone(f), id: next++, levelId }; all.push(made); return made.id as HazardId; },
    saveHazard: (_s, id, f) => void (all = all.map((h) => (h.id === id ? { ...structuredClone(f), id: h.id, levelId: h.levelId } : h))),
    removeHazard: (_s, id) => void (all = all.filter((h) => h.id !== id)),
    runOut: (_s, now) => all.filter((h) => h.ends <= now).map((h) => h.id as HazardId),
    exposures: (_s, levelId) => structuredClone(exposed.get(levelId) ?? new Map()),
    saveExposures: (_s, levelId, e) => void exposed.set(levelId, structuredClone(e)),
    exposedLevels: () => [...exposed].filter(([, e]) => e.size).map(([l]) => l),
  };
}

let levels = 0;
hazardsContract("memory hazards", memoryHazards, SINGLE, () => ++levels as LevelId);

const fire = (o: Partial<PlacedHazard> = {}) => ({ name: "Fire", look: "fire", area: {} as never, damage: "1d6", dc: 99, save: "agility", half: false, ends: 100, effectsWhenEnds: "ends", ...o }) as never;

test("a hazard's effects end when it's deactivated, removed or has run out (as the next one is made); found only if hidden; scripted ones listed", () => {
  let now = 0;
  const ended: number[] = [];
  const hazards = hazardsService(memoryHazards(), { now: () => now, endEffects: (_s, id) => void ended.push(id) });
  const at = 1 as LevelId;
  const a = hazards.addHazard(SINGLE, at, fire({ visibility: "hidden" }));
  const b = hazards.addHazard(SINGLE, at, fire({ ends: 10, activatesWhen: "game.vars.x" }));
  assert.deepEqual(hazards.scriptedHazards(SINGLE).map((h) => h.id), [b]);
  hazards.setDeactivated(SINGLE, a, true);
  assert.deepEqual([hazards.hazard(SINGLE, a)?.deactivated, ended], [true, [a]]);
  hazards.setDeactivated(SINGLE, a, false);
  assert.deepEqual([hazards.hazard(SINGLE, a)?.deactivated, ended], [undefined, [a]], "resumed: nothing ends");
  hazards.setFound(SINGLE, a);
  assert.equal(hazards.hazard(SINGLE, a)?.found, true);
  const c = hazards.addHazard(SINGLE, at, fire());
  hazards.setFound(SINGLE, c);
  assert.equal(hazards.hazard(SINGLE, c)?.found, undefined, "shown: nothing to find");
  now = 20;
  hazards.addHazard(SINGLE, at, fire());
  assert.deepEqual([ended, hazards.hazard(SINGLE, b)], [[a, b], undefined], "b ran out: its effects ended, gone");
  hazards.removeHazard(SINGLE, c);
  assert.deepEqual(ended, [a, b, c]);
});

test("someone no longer exposed to anything isn't kept", () => {
  const repo = memoryHazards(), hazards = hazardsService(repo, { now: () => 0, endEffects: () => {} });
  hazards.saveExposures(SINGLE, 1 as LevelId, new Map([[4, []], [5, [{ kind: "fire", extra: 0, last: 2, buildUp: 1, decay: 2, source: "Fire" }]]]));
  assert.deepEqual([...repo.exposures(SINGLE, 1 as LevelId).keys()], [5]);
});
