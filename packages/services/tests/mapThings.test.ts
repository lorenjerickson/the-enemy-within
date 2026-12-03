import { test } from "node:test";
import assert from "node:assert/strict";
import type { LevelId, LightId, MapControl, MapNote, MapVfxId } from "@tew/domain";
import { mapThingsService, type MapThingsRepository, type PlacedLight, type PlacedVfx } from "../src/mapThings.ts";
import { mapThingsContract } from "../src/contracts/mapThings.ts";
import { SINGLE } from "../src/scope.ts";

/** Map things in memory: the service's tests run on it, and it keeps the contract like any other. */
export function memoryMapThings(): MapThingsRepository {
  const lights: PlacedLight[] = [], vfx: PlacedVfx[] = [], notes: MapNote[] = [], controls: MapControl[] = [];
  let next = 1;
  const light = (id: LightId) => lights.find((l) => l.id === id);
  return {
    lights: (_s, levelId) => lights.filter((l) => l.levelId === levelId).map((l) => ({ ...l })),
    light: (_s, id) => ((l) => (l ? { ...l } : undefined))(light(id)),
    addLight: (_s, levelId, f) => { const made = { ...f, id: next++ as LightId, levelId, name: `Light ${next}`, on: true }; lights.push(made); return made.id; },
    saveLight: (_s, id, l) => void Object.assign(light(id)!, l),
    renameLight: (_s, id, name) => void Object.assign(light(id)!, { name }),
    setLightOn: (_s, id, on) => void Object.assign(light(id)!, { on }),
    removeLight: (_s, id) => void lights.splice(lights.findIndex((l) => l.id === id), 1),
    vfx: (_s, levelId) => vfx.filter((v) => v.levelId === levelId).map((v) => ({ ...v })),
    oneVfx: (_s, id) => ((v) => (v ? { ...v } : undefined))(vfx.find((v) => v.id === id)),
    addVfx: (_s, levelId, f) => { const made = { ...f, id: next++ as MapVfxId, levelId, name: `VFX ${next}`, on: true }; vfx.push(made); return made.id; },
    moveVfx: (_s, id, x, y) => void Object.assign(vfx.find((v) => v.id === id)!, { x, y }),
    renameVfx: (_s, id, name) => void Object.assign(vfx.find((v) => v.id === id)!, { name }),
    setVfxState: (_s, id, state) => void Object.assign(vfx.find((v) => v.id === id)!, state),
    removeVfx: (_s, id) => void vfx.splice(vfx.findIndex((v) => v.id === id), 1),
    notes: (_s, levelId) => notes.filter((n) => n.levelId === levelId).map((n) => ({ ...n })),
    addNote: (_s, levelId, f) => { const made = { ...f, id: next++, levelId, w: 4, h: 2 }; notes.push(made); return made.id; },
    setNoteText: (_s, id, text) => void Object.assign(notes.find((n) => n.id === id)!, { text }),
    resizeNote: (_s, id, w, h) => void Object.assign(notes.find((n) => n.id === id)!, { w, h }),
    removeNote: (_s, id) => void notes.splice(notes.findIndex((n) => n.id === id), 1),
    controls: (_s, levelId) => controls.filter((c) => c.levelId === levelId).map((c) => ({ ...c })),
    control: (_s, id) => ((c) => (c ? { ...c } : undefined))(controls.find((c) => c.id === id)),
    addControl: (_s, levelId, f) => { const made = { ...f, id: next++, levelId, script: "" }; controls.push(made); return made.id; },
    saveControlScript: (_s, id, script) => void Object.assign(controls.find((c) => c.id === id)!, { script }),
    removeControl: (_s, id) => void controls.splice(controls.findIndex((c) => c.id === id), 1),
  };
}

let levels = 0;
mapThingsContract("memory map things", memoryMapThings, SINGLE, () => ++levels as LevelId);

test("a light reaches at least half a cell", () => {
  const things = mapThingsService(memoryMapThings());
  const at = 1 as LevelId;
  const a = things.addLight(SINGLE, at, { kind: "point", x: 0, y: 0, radius: 0.1, angle: 0, spread: 360, flicker: false });
  assert.equal(things.light(SINGLE, a)?.radius, 0.5);
  things.saveLight(SINGLE, a, { radius: -2, flicker: true });
  assert.equal(things.light(SINGLE, a)?.radius, 0.5);
});

test("a VFX's intensity is 0..1; one over the whole map doesn't move; switching keeps its intensity", () => {
  const things = mapThingsService(memoryMapThings());
  const at = 1 as LevelId;
  const rain = things.addVfx(SINGLE, at, { kind: "rain", x: null, y: null, w: null, h: null, intensity: 3 });
  assert.equal(things.oneVfx(SINGLE, rain)?.intensity, 1);
  things.moveVfx(SINGLE, rain, 4, 4);
  assert.equal(things.oneVfx(SINGLE, rain)?.x, null);
  things.setVfxIntensity(SINGLE, rain, -1);
  things.setVfxOn(SINGLE, rain, false);
  assert.deepEqual(((v) => [v?.intensity, v?.on])(things.oneVfx(SINGLE, rain)), [0, false]);
  const fog = things.addVfx(SINGLE, at, { kind: "fog", x: 0, y: 0, w: 2, h: 2, intensity: 0.5 });
  things.moveVfx(SINGLE, fog, 4, 5);
  assert.deepEqual(((v) => [v?.x, v?.y])(things.oneVfx(SINGLE, fog)), [4, 5]);
});
