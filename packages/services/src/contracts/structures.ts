import { test } from "node:test";
import assert from "node:assert/strict";
import type { AssetId, LevelId } from "@wanderlust/domain";
import type { StructureRepository } from "../structures.ts";
import type { CampaignScope } from "../scope.ts";

/** What every StructureRepository must do, whatever stores it. `level` gives a fresh level of its own for each test. */
/** `asset` gives a picture a tile can show. */
export function structuresContract(name: string, repo: () => StructureRepository, scope: CampaignScope, level: () => LevelId, asset: () => AssetId): void {
  test(`${name}: structures come back as drawn, in the order added; doors start shut and unlocked`, () => {
    const r = repo(), at = level();
    const wall = r.addStructure(scope, at, { kind: "wall", x1: 0, y1: 0, x2: 4, y2: 0, targetLevelId: null });
    const door = r.addStructure(scope, at, { kind: "door", x1: 4, y1: 0, x2: 5, y2: 0, targetLevelId: null });
    assert.deepEqual(r.structures(scope, at).map((s) => [s.id, s.kind, s.x1, s.x2, s.levelId]), [[wall, "wall", 0, 4, at], [door, "door", 4, 5, at]]);
    assert.deepEqual([r.structure(scope, door)?.open, r.structure(scope, door)?.locked], [false, false]);
  });

  test(`${name}: ends move, structures go one at a time or a whole level at once`, () => {
    const r = repo(), at = level();
    const a = r.addStructure(scope, at, { kind: "wall", x1: 0, y1: 0, x2: 4, y2: 0, targetLevelId: null });
    r.addStructure(scope, at, { kind: "window", x1: 0, y1: 1, x2: 2, y2: 1, targetLevelId: null });
    const b = r.addStructure(scope, at, { kind: "wall", x1: 0, y1: 2, x2: 4, y2: 2, targetLevelId: null });
    r.setEnds(scope, a, { x1: 1, y1: 0, x2: 6, y2: 0 });
    assert.deepEqual(((s) => [s?.x1, s?.x2])(r.structure(scope, a)), [1, 6]);
    r.removeStructure(scope, b);
    assert.equal(r.structure(scope, b), undefined);
    assert.equal(r.removeLevelStructures(scope, at), 2);
    assert.deepEqual(r.structures(scope, at), []);
  });

  test(`${name}: a split line ends at the point and a like piece runs on to the old end`, () => {
    const r = repo(), at = level();
    const door = r.addStructure(scope, at, { kind: "door", x1: 0, y1: 0, x2: 4, y2: 0, targetLevelId: null });
    const made = r.splitStructure(scope, door, { x: 2, y: 0 });
    const [first, second] = [r.structure(scope, door)!, r.structure(scope, made)!];
    assert.deepEqual([first.x1, first.x2, second.x1, second.x2, second.kind, second.levelId], [0, 2, 2, 4, "door", at]);
    assert.deepEqual([second.open, second.locked, second.lockDc], [first.open, first.locked, first.lockDc]);
  });

  test(`${name}: a door's state and lock are kept`, () => {
    const r = repo(), at = level();
    const door = r.addStructure(scope, at, { kind: "door", x1: 0, y1: 0, x2: 1, y2: 0, targetLevelId: null });
    r.saveDoorState(scope, door, { open: false, locked: true });
    r.setLockDc(scope, door, 17);
    assert.deepEqual(((d) => [d?.open, d?.locked, d?.lockDc])(r.structure(scope, door)), [false, true, 17]);
    r.saveDoorState(scope, door, { open: true, locked: false });
    assert.deepEqual(((d) => [d?.open, d?.locked])(r.structures(scope, at)[0]), [true, false]);
    r.renameStructure(scope, door, "Cellar door");
    assert.equal(r.structure(scope, door)?.name, "Cellar door");
  });

  test(`${name}: tiles come back as placed, with their picture; they move and go`, () => {
    const r = repo(), at = level(), pic = asset();
    const a = r.addTile(scope, at, { assetId: pic, col: 1, row: 2, cols: 2, rows: 1 });
    const b = r.addTile(scope, at, { assetId: pic, col: 0, row: 0, cols: 1, rows: 1 });
    assert.deepEqual(r.tiles(scope, at).map((t) => [t.id, t.levelId, t.assetId, t.col, t.row, t.cols, t.rows]), [[a, at, pic, 1, 2, 2, 1], [b, at, pic, 0, 0, 1, 1]]);
    assert.equal(typeof r.tile(scope, a)?.url, "string");
    r.moveTile(scope, a, 5, 6);
    assert.deepEqual(((t) => [t?.col, t?.row])(r.tile(scope, a)), [5, 6]);
    r.removeTile(scope, b);
    assert.deepEqual(r.tiles(scope, at).map((t) => t.id), [a]);
  });
}
