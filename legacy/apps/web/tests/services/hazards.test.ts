import { test } from "node:test";
import assert from "node:assert/strict";
import type { CreatureId, HazardId, LevelId } from "@tew/domain";
import type { Exposures } from "@tew/engine/exposure";
import { hazardsService, type HazardRepository, type PlacedHazard } from "@tew/services/hazards";
import { sqliteHazards } from "@/lib/db/hazardsRepository";
import { sqliteTokens } from "@/lib/db/tokensRepository";
import { creature, level, RUN } from "../db/seed";


const fire = (o: Partial<PlacedHazard> = {}) => ({ name: "Fire", look: "fire", area: {} as never, damage: "1d6", dc: 99, save: "agility", half: false, ends: 100, effectsWhenEnds: "ends", ...o }) as never;

test("a hazard's effects end when it's deactivated, removed or has run out (as the next one is made); found only if hidden; scripted ones listed", () => {
  let now = 0;
  const ended: number[] = [];
  const hazards = hazardsService(sqliteHazards, { now: () => now, endEffects: (_s, id) => void ended.push(id) });
  const at = 1 as LevelId;
  const a = hazards.addHazard(RUN, at, fire({ visibility: "hidden" }));
  const b = hazards.addHazard(RUN, at, fire({ ends: 10, activatesWhen: "game.vars.x" }));
  assert.deepEqual(hazards.scriptedHazards(RUN).map((h) => h.id), [b]);
  hazards.setDeactivated(RUN, a, true);
  assert.deepEqual([hazards.hazard(RUN, a)?.deactivated, ended], [true, [a]]);
  hazards.setDeactivated(RUN, a, false);
  assert.deepEqual([hazards.hazard(RUN, a)?.deactivated, ended], [undefined, [a]], "resumed: nothing ends");
  hazards.setFound(RUN, a);
  assert.equal(hazards.hazard(RUN, a)?.found, true);
  const c = hazards.addHazard(RUN, at, fire());
  hazards.setFound(RUN, c);
  assert.equal(hazards.hazard(RUN, c)?.found, undefined, "shown: nothing to find");
  now = 20;
  hazards.addHazard(RUN, at, fire());
  assert.deepEqual([ended, hazards.hazard(RUN, b)], [[a, b], undefined], "b ran out: its effects ended, gone");
  hazards.removeHazard(RUN, c);
  assert.deepEqual(ended, [a, b, c]);
});

test("someone no longer exposed to anything isn't kept", () => {
  const repo = sqliteHazards, hazards = hazardsService(repo, { now: () => 0, endEffects: () => {} });
  const at = level("Smoke") as LevelId, rat = creature("Rat") as CreatureId; // harm is kept on tokens on the level (P5b-7d-4)
  const [a, b] = [0, 1].map((col) => sqliteTokens.addToken(RUN, at, { creatureId: rat }, col, 0));
  hazards.saveExposures(RUN, at, new Map([[a, []], [b, [{ kind: "fire", extra: 0, last: 2, buildUp: 1, decay: 2, source: "Fire" }]]]));
  assert.deepEqual([...repo.exposures(RUN, at).keys()], [b]);
});
