import { test } from "node:test";
import assert from "node:assert/strict";
import type { AssetId, LevelId, StructureId } from "@tew/domain";
import { structuresService, type PlacedStructure, type PlacedTile } from "@tew/services/structures";
import { SINGLE } from "@tew/services/scope";
import { level } from "../db/seed";
import { sqliteStructures } from "@/lib/db/structuresRepository";


test("a level link doesn't move or split; a line doesn't split at its ends", () => {
  const structures = structuresService(sqliteStructures);
  const at = level() as LevelId;
  const link = structures.addStructure(SINGLE, at, { kind: "staircase", x1: 1, y1: 1, x2: 2, y2: 2, targetLevelId: level("Upstairs") as LevelId });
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
  const structures = structuresService(sqliteStructures);
  const at = level() as LevelId;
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
  assert.deepEqual(((w) => [w?.open, w?.lockDc])(structures.structure(SINGLE, wall)), [false, 15]); // untouched: the default lock DC
});
