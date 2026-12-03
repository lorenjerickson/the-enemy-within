import { test } from "node:test";
import assert from "node:assert/strict";
import type { LevelId, LightId, MapControl, MapNote, MapVfxId } from "@tew/domain";
import { mapThingsService, type MapFx, type MapThingsRepository, type Ping, type PlacedLight, type PlacedVfx } from "../src/mapThings.ts";
import { mapThingsContract } from "../src/contracts/mapThings.ts";
import { SINGLE } from "../src/scope.ts";

/** Map things in memory: the service's tests run on it, and it keeps the contract like any other. */
export function memoryMapThings(): MapThingsRepository {
  const lights: PlacedLight[] = [], vfx: PlacedVfx[] = [], notes: MapNote[] = [], controls: MapControl[] = [];
  let pings: (Ping & { levelId: LevelId; at: number })[] = [], fxs: (MapFx & { levelId: LevelId })[] = [];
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
    addPing: (_s, levelId, p, at) => void pings.push({ ...p, id: next++, levelId, at }),
    pings: (_s, levelId, afterId, since) => pings.filter((p) => p.levelId === levelId && p.id > afterId && p.at > since).map(({ levelId: _l, at: _a, ...p }) => p),
    forgetPings: (_s, before) => void (pings = pings.filter((p) => p.at >= before)),
    addMapFx: (_s, levelId, starts, fx) => void fxs.push({ id: next++, levelId, starts, fx }),
    mapFx: (_s, levelId, afterId, since) => fxs.filter((f) => f.levelId === levelId && f.id > afterId && f.starts > since).map(({ levelId: _l, ...f }) => f),
    forgetMapFx: (_s, before) => void (fxs = fxs.filter((f) => f.starts >= before)),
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

test("a ping shows for a few seconds; pings and things to draw are kept a minute", () => {
  let clock = 100_000;
  const repo = memoryMapThings(), things = mapThingsService(repo, () => clock);
  const at = 1 as LevelId;
  things.ping(SINGLE, at, { x: 1, y: 1, userId: 1, name: "GM", gm: true });
  assert.equal(things.pingsSince(SINGLE, at, 0).length, 1);
  clock += 5000;
  assert.equal(things.pingsSince(SINGLE, at, 0).length, 0, "gone after a few seconds");
  assert.equal(repo.pings(SINGLE, at, 0, 0).length, 1, "still kept");
  clock += 60_000;
  things.ping(SINGLE, at, { x: 2, y: 2, userId: 1, name: "GM", gm: true });
  assert.deepEqual(repo.pings(SINGLE, at, 0, 0).map((p) => p.x), [2], "a minute on, the old one is cleared");
  things.addMapFx(SINGLE, at, clock, { kind: "area" } as never);
  assert.equal(things.mapFxSince(SINGLE, at, 0).length, 1);
  clock += 61_000;
  assert.equal(things.mapFxSince(SINGLE, at, 0).length, 0);
});
