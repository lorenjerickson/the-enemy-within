import { test } from "node:test";
import assert from "node:assert/strict";
import type { LevelId, LightId } from "@tew/domain";
import { mapThingsService, type MapThingsRepository, type PlacedLight } from "../src/mapThings.ts";
import { mapThingsContract } from "../src/contracts/mapThings.ts";
import { SINGLE } from "../src/scope.ts";

/** Map things in memory: the service's tests run on it, and it keeps the contract like any other. */
export function memoryMapThings(): MapThingsRepository {
  const lights: PlacedLight[] = [];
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
