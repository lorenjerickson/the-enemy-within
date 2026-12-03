import { test } from "node:test";
import assert from "node:assert/strict";
import type { Level, LevelId, Location, LocationId, PartyStart } from "@tew/domain";
import { mapsService, type MapRepository } from "../src/maps.ts";
import { mapsContract } from "../src/contracts/maps.ts";
import { SINGLE } from "../src/scope.ts";

/** Locations and levels in memory: the service's tests run on it, and it keeps the contract like any other. */
export function memoryMaps(): MapRepository {
  const locations: Location[] = [], levels: Level[] = [];
  let start: PartyStart | undefined, gm: LevelId | undefined, next = 1;
  const newLevel = (locationId: LocationId, name: string, position: number): Level => ({
    id: next++ as LevelId, locationId, name, position, background: { color: "#000", texture: null, mode: "fill" } as never, mapImage: {} as never, grid: {} as never,
    templateColors: {} as never, illumination: 1, figureHeight: 1, hideWalls: false, hidden: [],
  });
  const of = (at: LocationId) => levels.filter((l) => l.locationId === at).sort((a, b) => b.position - a.position);
  return {
    locations: () => [...locations].sort((a, b) => Number(a.parentId !== null) - Number(b.parentId !== null) || a.name.localeCompare(b.name)),
    location: (_s, id) => locations.find((l) => l.id === id),
    saveLocation: (s, id, l) => {
      if (id === null) { const made = { ...l, id: next++ as LocationId, worldId: s.worldId }; locations.push(made); return made.id; }
      Object.assign(locations.find((x) => x.id === id)!, l);
      return id;
    },
    level: (_s, id) => levels.find((l) => l.id === id),
    levels: (_s, at) => { if (!of(at).length) levels.push(newLevel(at, "Ground", 0)); return of(at).map((l) => ({ ...l, hidden: [...l.hidden] })); },
    addLevel: (_s, at, name) => { const l = newLevel(at, name, Math.max(-1, ...of(at).map((x) => x.position)) + 1); levels.push(l); return l.id; },
    removeLevel: (_s, id) => void levels.splice(levels.findIndex((l) => l.id === id), 1),
    saveLevelSettings: (_s, id, settings) => void Object.assign(levels.find((l) => l.id === id)!, settings),
    setLayerHidden: (_s, id, layer, hidden) => { const l = levels.find((x) => x.id === id)!; l.hidden = hidden ? [...new Set([...l.hidden, layer])] : l.hidden.filter((x) => x !== layer); },
    partyStart: () => start,
    savePartyStart: (_s, st) => void (start = st ?? undefined),
    gmViewLevel: () => gm,
    setGmViewLevel: (_s, id) => void (gm = id ?? undefined),
    partyLevel: () => undefined,
  };
}

mapsContract("memory maps", memoryMaps, SINGLE);

test("a location's parent must exist and can't be itself or inside it", () => {
  const maps = mapsService(memoryMaps());
  const town = maps.saveLocation(SINGLE, null, { parentId: null, name: "Town", description: "" });
  const inn = maps.saveLocation(SINGLE, null, { parentId: town, name: "Inn", description: "" });
  assert.throws(() => maps.saveLocation(SINGLE, town, { parentId: inn, name: "Town", description: "" }), /inside itself/);
  assert.throws(() => maps.saveLocation(SINGLE, inn, { parentId: inn, name: "Inn", description: "" }), /inside itself/);
  assert.throws(() => maps.saveLocation(SINGLE, null, { parentId: 999 as LocationId, name: "Nowhere", description: "" }), /Unknown parent/);
});

test("the GM looks at the level they chose, else where the party is", () => {
  const repo = { ...memoryMaps(), partyLevel: () => 7 as LevelId };
  const maps = mapsService(repo);
  assert.equal(maps.gmLevel(SINGLE), 7);
  maps.setGmViewLevel(SINGLE, 3 as LevelId);
  assert.equal(maps.gmLevel(SINGLE), 3);
});
