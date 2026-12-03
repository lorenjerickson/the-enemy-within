import { test } from "node:test";
import assert from "node:assert/strict";
import type { LevelId } from "@tew/domain";
import type { LightFields, MapThingsRepository } from "../mapThings.ts";
import type { CampaignScope } from "../scope.ts";

const LAMP: LightFields = { kind: "point", x: 2.5, y: 3.5, radius: 4, angle: 0, spread: 360, flicker: true };

/** What every MapThingsRepository must do, whatever stores it. `level` gives a fresh level of its own for each test. */
export function mapThingsContract(name: string, repo: () => MapThingsRepository, scope: CampaignScope, level: () => LevelId): void {
  test(`${name}: lights come back as placed, in order, switched on and named`, () => {
    const r = repo(), at = level();
    const a = r.addLight(scope, at, LAMP);
    const b = r.addLight(scope, at, { ...LAMP, kind: "directional", angle: 90, spread: 60, flicker: false });
    assert.deepEqual(r.lights(scope, at).map((l) => [l.id, l.levelId, l.kind, l.x, l.y, l.radius, l.angle, l.spread, l.flicker, l.on]), [
      [a, at, "point", 2.5, 3.5, 4, 0, 360, true, true],
      [b, at, "directional", 2.5, 3.5, 4, 90, 60, false, true],
    ]);
    assert.equal(typeof r.light(scope, a)?.name, "string");
  });

  test(`${name}: a light is saved, renamed, switched and removed`, () => {
    const r = repo(), at = level();
    const a = r.addLight(scope, at, LAMP);
    r.saveLight(scope, a, { radius: 6, flicker: false });
    r.renameLight(scope, a, "Brazier");
    r.setLightOn(scope, a, false);
    assert.deepEqual(((l) => [l?.radius, l?.flicker, l?.name, l?.on])(r.light(scope, a)), [6, false, "Brazier", false]);
    r.removeLight(scope, a);
    assert.equal(r.light(scope, a), undefined);
    assert.deepEqual(r.lights(scope, at), []);
  });
}
