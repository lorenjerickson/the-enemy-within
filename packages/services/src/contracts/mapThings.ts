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

  test(`${name}: VFX come back as placed, switched on and named; they move, change and go`, () => {
    const r = repo(), at = level();
    const rain = r.addVfx(scope, at, { kind: "rain", x: null, y: null, w: null, h: null, intensity: 0.5 });
    const fog = r.addVfx(scope, at, { kind: "fog", x: 1, y: 2, w: 3, h: 4, intensity: 1 });
    assert.deepEqual(r.vfx(scope, at).map((v) => [v.id, v.levelId, v.kind, v.x, v.w, v.intensity, v.on]), [[rain, at, "rain", null, null, 0.5, true], [fog, at, "fog", 1, 3, 1, true]]);
    r.moveVfx(scope, fog, 5, 6);
    r.renameVfx(scope, fog, "Mist");
    r.setVfxState(scope, fog, { on: false, intensity: 0.25 });
    assert.deepEqual(((v) => [v?.x, v?.y, v?.w, v?.name, v?.on, v?.intensity])(r.oneVfx(scope, fog)), [5, 6, 3, "Mist", false, 0.25]);
    r.removeVfx(scope, rain);
    assert.deepEqual(r.vfx(scope, at).map((v) => v.id), [fog]);
  });

  test(`${name}: notes come back as placed; their text and size change; they go`, () => {
    const r = repo(), at = level();
    const a = r.addNote(scope, at, { x: 1, y: 2, text: "Trapdoor" });
    const b = r.addNote(scope, at, { x: 3, y: 4, text: "" });
    r.setNoteText(scope, a, "Trapdoor (rusted)");
    r.resizeNote(scope, a, 5, 2);
    assert.deepEqual(r.notes(scope, at).map((n) => [n.id, n.levelId, n.x, n.y, n.text]), [[a, at, 1, 2, "Trapdoor (rusted)"], [b, at, 3, 4, ""]]);
    assert.deepEqual(((n) => [n?.w, n?.h])(r.notes(scope, at)[0]), [5, 2]);
    r.removeNote(scope, b);
    assert.deepEqual(r.notes(scope, at).map((n) => n.id), [a]);
  });

  test(`${name}: controls come back as added, with no script at first; a script is kept; they go`, () => {
    const r = repo(), at = level();
    const a = r.addControl(scope, at, { edge: "top", icon: "GiDoorway", label: "Open the gate" });
    assert.deepEqual(r.controls(scope, at).map((c) => [c.id, c.levelId, c.edge, c.icon, c.label, c.script]), [[a, at, "top", "GiDoorway", "Open the gate", ""]]);
    r.saveControlScript(scope, a, "game.vars.gate = true");
    assert.equal(r.control(scope, a)?.script, "game.vars.gate = true");
    r.removeControl(scope, a);
    assert.equal(r.control(scope, a), undefined);
  });
}
