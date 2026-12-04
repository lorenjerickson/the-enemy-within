import { test } from "node:test";
import assert from "node:assert/strict";
import type { HazardId, LevelId } from "@tew/domain";
import type { Exposures } from "@tew/engine/exposure";
import { hazardsService, type HazardRepository, type PlacedHazard } from "@tew/services/hazards";
import { SINGLE } from "@tew/services/scope";
import { sqliteHazards } from "@/lib/db/hazardsRepository";


const fire = (o: Partial<PlacedHazard> = {}) => ({ name: "Fire", look: "fire", area: {} as never, damage: "1d6", dc: 99, save: "agility", half: false, ends: 100, effectsWhenEnds: "ends", ...o }) as never;

test("a hazard's effects end when it's deactivated, removed or has run out (as the next one is made); found only if hidden; scripted ones listed", () => {
  let now = 0;
  const ended: number[] = [];
  const hazards = hazardsService(sqliteHazards, { now: () => now, endEffects: (_s, id) => void ended.push(id) });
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
  const repo = sqliteHazards, hazards = hazardsService(repo, { now: () => 0, endEffects: () => {} });
  hazards.saveExposures(SINGLE, 1 as LevelId, new Map([[4, []], [5, [{ kind: "fire", extra: 0, last: 2, buildUp: 1, decay: 2, source: "Fire" }]]]));
  assert.deepEqual([...repo.exposures(SINGLE, 1 as LevelId).keys()], [5]);
});
