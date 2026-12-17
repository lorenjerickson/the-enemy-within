import { test } from "node:test";
import assert from "node:assert/strict";
import { blockers, breakLine, breakPoint, endAt, litArea, pieceAt, snapEnd, straighten, type Piece } from "../src/structureLines.ts";
import { insidePolygon } from "../src/visibility.ts";

const wall = { a: { x: 0, y: 0 }, b: { x: 20, y: 0 } };
const side = { a: { x: 20, y: 0 }, b: { x: 20, y: 30 } };

test("an end joins a nearby end, lands squarely on a nearby line, lines up with an end, or stays where it's dropped", () => {
  assert.deepEqual(snapEnd({ x: 19.6, y: 0.3 }, [wall], 1), { x: 20, y: 0 });
  assert.deepEqual(snapEnd({ x: 8.37, y: 0.6 }, [wall], 1), { x: 8.35, y: 0 });
  assert.deepEqual(snapEnd({ x: 20.4, y: 12.2 }, [wall, side], 1), { x: 20, y: 12.2 });
  assert.deepEqual(snapEnd({ x: 40.3, y: 10 }, [side], 1, [{ x: 40, y: 0 }]), { x: 40, y: 10 });
  assert.deepEqual(snapEnd({ x: 33.333, y: 44.444 }, [wall], 1), { x: 33.35, y: 44.45 });
});

test("Shift keeps a line straight; a line breaks at the nearest point on it, but not at its ends", () => {
  assert.deepEqual(straighten({ x: 0, y: 0 }, { x: 10, y: 2 }), { x: 10, y: 0 });
  assert.deepEqual(straighten({ x: 0, y: 0 }, { x: 1, y: -9 }), { x: 0, y: -9 });
  const at = breakPoint(wall, { x: 12, y: 1.5 });
  assert.deepEqual(at, { x: 12, y: 0 });
  assert.deepEqual(breakLine(wall, at!), [{ a: { x: 0, y: 0 }, b: { x: 12, y: 0 } }, { a: { x: 12, y: 0 }, b: { x: 20, y: 0 } }]);
  assert.equal(breakPoint(wall, { x: 20.02, y: 0 }), null);
});

test("the piece under a point is the nearest line, else a link holding it; an end under a point says which", () => {
  const pieces: Piece[] = [
    { id: "w", kind: "wall", ...wall }, { id: "s", kind: "door", ...side },
    { id: "l", kind: "link", a: { x: 5, y: 5 }, b: { x: 10, y: 10 } },
  ];
  assert.equal(pieceAt(pieces, { x: 10, y: 0.5 }, 1)?.id, "w");
  assert.equal(pieceAt(pieces, { x: 7, y: 8 }, 1)?.id, "l");
  assert.equal(pieceAt(pieces, { x: 30, y: 30 }, 1), null);
  assert.deepEqual(endAt(pieces, { x: 19.8, y: 29.5 }, 1), { id: "s", end: "b" });
});

test("F4c: a lamp lights round it but not past a wall or a closed door; a cone lights only the way it faces", () => {
  const walls = blockers([
    { blocksMovement: true, blocksSight: true, blocksLight: true, opens: false, a: { x: 20, y: -50 }, b: { x: 20, y: 50 } },
    { blocksMovement: true, blocksSight: true, blocksLight: true, opens: true, open: true, a: { x: -50, y: 20 }, b: { x: 50, y: 20 } },
  ]);
  const lamp = litArea({ kind: "point", at: { x: 0, y: 0 }, radius: 30, angle: 0, spread: 360 }, walls);
  assert.ok(insidePolygon({ x: 10, y: 0 }, lamp) && insidePolygon({ x: 0, y: 25 }, lamp));
  assert.ok(!insidePolygon({ x: 25, y: 0 }, lamp), "past the wall");
  const cone = litArea({ kind: "cone", at: { x: 0, y: 0 }, radius: 30, angle: 90, spread: 60 }, []);
  assert.ok(insidePolygon({ x: 0, y: 20 }, cone) && !insidePolygon({ x: 0, y: -20 }, cone) && !insidePolygon({ x: 20, y: 0 }, cone));
});
