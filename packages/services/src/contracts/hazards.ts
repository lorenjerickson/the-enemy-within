import { test } from "node:test";
import assert from "node:assert/strict";
import type { LevelId } from "@wanderlust/domain";
import type { Exposure } from "@wanderlust/engine/exposure";
import type { HazardFields, HazardRepository } from "../hazards.ts";
import type { CampaignScope } from "../scope.ts";

const PIT: HazardFields = {
  name: "Spike pit", look: "fog", area: { shape: "circle", origin: { x: 2, y: 2 }, size: 1, dir: 0 } as never, damage: "2d6", dc: 12, save: "agility", half: true,
  ends: 1e9, effectsWhenEnds: "ends", activation: "dormant", activatedBy: ["enter"], visibility: "hidden", activatesWhen: "game.vars.open",
};

/** What every HazardRepository must do, whatever stores it. `level` gives a fresh level of its own for each test. */
/** `tokenOn` puts someone on a level: lingering harm is kept on the token it hurts (P5b-7d-4). */
export function hazardsContract(name: string, repo: () => HazardRepository, scope: CampaignScope, level: () => LevelId, tokenOn: (level: LevelId) => number): void {
  test(`${name}: hazards come back as written, on their level, in order, until they run out`, () => {
    const r = repo(), at = level();
    const pit = r.addHazard(scope, at, PIT);
    const smoke = r.addHazard(scope, at, { ...PIT, name: "Smoke", ends: 50, activatesWhen: undefined });
    assert.deepEqual(r.hazards(scope, at, 10).map((h) => [h.id, h.levelId, h.name]), [[pit, at, "Spike pit"], [smoke, at, "Smoke"]]);
    const { id: _i, levelId: _l, ...back } = r.hazard(scope, pit)!;
    assert.deepEqual(back, PIT, "every field as written");
    assert.deepEqual(r.hazards(scope, at, 60).map((h) => h.id), [pit], "the smoke ran out");
    assert.ok(r.everyHazard(scope, 60).some((h) => h.id === pit));
    assert.ok(r.runOut(scope, 60).includes(smoke));
  });

  test(`${name}: a hazard is saved and removed`, () => {
    const r = repo(), at = level();
    const pit = r.addHazard(scope, at, PIT);
    r.saveHazard(scope, pit, { ...PIT, name: "Covered pit", deactivated: true });
    assert.deepEqual(((h) => [h?.name, h?.deactivated])(r.hazard(scope, pit)), ["Covered pit", true]);
    r.removeHazard(scope, pit);
    assert.equal(r.hazard(scope, pit), undefined);
  });

  test(`${name}: who's exposed on a level is kept, per level; levels with someone exposed are listed`, () => {
    const r = repo(), at = level(), other = level(), t = tokenOn(at);
    const burning: Exposure = { kind: "fire", extra: 1, last: 3, buildUp: 1, decay: 2, source: "Burning oil" };
    r.saveExposures(scope, at, new Map([[t, [burning]]]));
    assert.deepEqual([...r.exposures(scope, at)], [[t, [burning]]]);
    assert.deepEqual([...r.exposures(scope, other)], []);
    assert.ok(r.exposedLevels(scope).includes(at) && !r.exposedLevels(scope).includes(other));
    r.saveExposures(scope, at, new Map());
    assert.ok(!r.exposedLevels(scope).includes(at), "no one exposed now");
  });
}
