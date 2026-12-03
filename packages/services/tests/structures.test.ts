import { test } from "node:test";
import assert from "node:assert/strict";
import type { AssetId, LevelId, StructureId } from "@tew/domain";
import { structuresService, type PlacedStructure, type PlacedTile, type StructureRepository } from "../src/structures.ts";
import { structuresContract } from "../src/contracts/structures.ts";
import { SINGLE } from "../src/scope.ts";

/** Structures in memory: the service's tests run on it, and it keeps the contract like any other. */
export function memoryStructures(): StructureRepository {
  const all: PlacedStructure[] = [], tiles: PlacedTile[] = [];
  let next = 1;
  const find = (id: StructureId) => all.find((s) => s.id === id);
  return {
    structures: (_s, levelId) => all.filter((s) => s.levelId === levelId).map((s) => ({ ...s })),
    structure: (_s, id) => ((s) => (s ? { ...s } : undefined))(find(id)),
    addStructure: (_s, levelId, f) => {
      const made: PlacedStructure = { ...f, id: next++ as StructureId, levelId, name: null, lockDc: 10, open: false, locked: false, targetName: null };
      all.push(made);
      return made.id;
    },
    removeStructure: (_s, id) => void all.splice(all.findIndex((s) => s.id === id), 1),
    removeLevelStructures: (_s, levelId) => {
      const gone = all.filter((s) => s.levelId === levelId);
      for (const s of gone) all.splice(all.indexOf(s), 1);
      return gone.length;
    },
    setEnds: (_s, id, ends) => void Object.assign(find(id)!, ends),
    renameStructure: (_s, id, name) => void Object.assign(find(id)!, { name }),
    splitStructure: (_s, id, at) => {
      const s = find(id)!;
      const made: PlacedStructure = { ...s, id: next++ as StructureId, x1: at.x, y1: at.y };
      Object.assign(s, { x2: at.x, y2: at.y });
      all.push(made);
      return made.id;
    },
    saveDoorState: (_s, id, state) => void Object.assign(find(id)!, state),
    setLockDc: (_s, id, lockDc) => void Object.assign(find(id)!, { lockDc }),
    tiles: (_s, levelId) => tiles.filter((t) => t.levelId === levelId).map((t) => ({ ...t })),
    tile: (_s, id) => ((t) => (t ? { ...t } : undefined))(tiles.find((t) => t.id === id)),
    addTile: (_s, levelId, f) => { const made = { ...f, id: next++, levelId, name: `asset ${f.assetId}`, url: `/media/${f.assetId}` }; tiles.push(made); return made.id; },
    moveTile: (_s, id, col, row) => void Object.assign(tiles.find((t) => t.id === id)!, { col, row }),
    removeTile: (_s, id) => void tiles.splice(tiles.findIndex((t) => t.id === id), 1),
  };
}

let levels = 0;
structuresContract("memory structures", memoryStructures, SINGLE, () => ++levels as LevelId, () => 1 as AssetId);

test("a level link doesn't move or split; a line doesn't split at its ends", () => {
  const structures = structuresService(memoryStructures());
  const at = 1 as LevelId;
  const link = structures.addStructure(SINGLE, at, { kind: "staircase", x1: 1, y1: 1, x2: 2, y2: 2, targetLevelId: 2 as LevelId });
  structures.setEnds(SINGLE, link, { x1: 5, y1: 5, x2: 6, y2: 6 });
  assert.equal(structures.structure(SINGLE, link)?.x1, 1);
  assert.equal(structures.splitStructure(SINGLE, link, { x: 1.5, y: 1.5 }), null);
  const wall = structures.addStructure(SINGLE, at, { kind: "wall", x1: 0, y1: 0, x2: 4, y2: 0, targetLevelId: null });
  assert.equal(structures.splitStructure(SINGLE, wall, { x: 4, y: 0 }), null);
  assert.equal(structures.splitStructure(SINGLE, wall, { x: 0, y: 0 }), null);
  assert.notEqual(structures.splitStructure(SINGLE, wall, { x: 1, y: 0 }), null);
  structures.setEnds(SINGLE, wall, { x1: 0, y1: 0, x2: 3, y2: 0 });
  assert.equal(structures.structure(SINGLE, wall)?.x2, 3);
});

test("a locked door stays shut; locking shuts it; only doors have state; a lock needs a whole number, at least 1", () => {
  const structures = structuresService(memoryStructures());
  const at = 1 as LevelId;
  const door = structures.addStructure(SINGLE, at, { kind: "door", x1: 0, y1: 0, x2: 1, y2: 0, targetLevelId: null });
  const state = () => ((d) => [d?.open, d?.locked])(structures.structure(SINGLE, door));
  structures.setDoorOpen(SINGLE, door, true);
  assert.deepEqual(state(), [true, false]);
  structures.setDoorLocked(SINGLE, door, true);
  assert.deepEqual(state(), [false, true]);
  structures.setDoorOpen(SINGLE, door, true);
  assert.deepEqual(state(), [false, true]);
  structures.setDoorLocked(SINGLE, door, false);
  assert.deepEqual(state(), [false, false]);
  structures.setLockDc(SINGLE, door, 0.2);
  assert.equal(structures.structure(SINGLE, door)?.lockDc, 1);
  structures.setLockDc(SINGLE, door, 14.6);
  assert.equal(structures.structure(SINGLE, door)?.lockDc, 15);
  const wall = structures.addStructure(SINGLE, at, { kind: "wall", x1: 0, y1: 1, x2: 1, y2: 1, targetLevelId: null });
  structures.setDoorOpen(SINGLE, wall, true);
  structures.setLockDc(SINGLE, wall, 20);
  assert.deepEqual(((w) => [w?.open, w?.lockDc])(structures.structure(SINGLE, wall)), [false, 10]);
});
