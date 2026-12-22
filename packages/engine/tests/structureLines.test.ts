import { test } from "node:test";
import assert from "node:assert/strict";
import { blockers, breakLine, breakPoint, brightness, distanceFade, endAt, lightAt, lightFade, litArea, pieceAt, snapEnd, straighten, type Piece } from "../src/structureLines.ts";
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

test("W3: a light fades with distance as the inverse square, softly cut to nothing at its range (B, k = 8)", () => {
  assert.equal(distanceFade(0), 1);
  assert.equal(distanceFade(1), 0);
  assert.ok(Math.abs(distanceFade(0.5) - (0.9375 ** 2) / 3) < 1e-9);
  for (let t = 0; t <= 1; t += 0.05) assert.ok(Math.abs(distanceFade(t, 0) - lightFade(t)) < 1e-9, "falloff 0: soft, curve A");
  assert.ok(Math.abs(distanceFade(0.5, 24) - (0.9375 ** 2) / 7) < 1e-9, "falloff 24: sharp");
  assert.ok(distanceFade(0.3, 0) > distanceFade(0.3, 8) && distanceFade(0.3, 8) > distanceFade(0.3, 24), "sharper falls off sooner");
  for (const k of [0, 8, 24]) { assert.equal(distanceFade(0, k), 1); assert.equal(distanceFade(1, k), 0); }
  const slope = (t: number) => (distanceFade(t + 1e-4) - distanceFade(t - 1e-4)) / 2e-4;
  assert.ok(Math.abs(slope(0.9999)) < 0.01, "flat at the edge: no rim");
  assert.ok(distanceFade(0.1) - distanceFade(0.3) > distanceFade(0.7) - distanceFade(0.9), "falls fastest near the light, a long faint tail");
  for (let t = 0.05; t < 1; t += 0.05) assert.ok(distanceFade(t) < distanceFade(t - 0.05), "only gets dimmer");
});

test("W3: a beam fades smoothly across its width to nothing at its edge: no knee, no rim", () => {
  assert.equal(lightFade(0), 1);
  assert.equal(lightFade(1), 0);
  assert.ok(Math.abs(lightFade(0.5) - 0.5625) < 1e-9);
  // Its slope changes smoothly (no knee) and is flat at the edge (no rim).
  const slope = (t: number) => (lightFade(t + 1e-4) - lightFade(t - 1e-4)) / 2e-4;
  for (let t = 0.05; t < 0.95; t += 0.05) assert.ok(Math.abs(slope(t + 0.05) - slope(t)) < 0.4, `smooth at ${t.toFixed(2)}`);
  assert.ok(Math.abs(slope(0.9999)) < 0.01, "flat at the edge");
  assert.ok(lightFade(0.3) > lightFade(0.5) && lightFade(0.7) > lightFade(0.9), "it only gets dimmer");
});

test("W3: no hard edges: a cone fades across its width too, and walls stop light", () => {
  const cone = { kind: "cone" as const, at: { x: 0, y: 0 }, radius: 30, angle: 0, spread: 60 };
  const area = litArea(cone, []);
  const middle = lightAt(cone, { x: 10, y: 0 }, area), aside = lightAt(cone, { x: 10, y: 10 * Math.tan(Math.PI / 12) }, area);
  assert.ok(middle > aside && aside > 0, "dimmer halfway to the beam's edge");
  assert.equal(lightAt(cone, { x: 10, y: 10 * Math.tan(Math.PI / 6) + 0.01 }, area), 0, "nothing past its edge");
  const wall = [{ a: { x: 5, y: -10 }, b: { x: 5, y: 10 } }];
  const lamp = { kind: "point" as const, at: { x: 0, y: 0 }, radius: 30, angle: 0, spread: 360 };
  assert.equal(lightAt(lamp, { x: 10, y: 0 }, litArea(lamp, wall)), 0, "behind a wall");
  assert.equal(lightAt({ ...lamp, on: false }, { x: 1, y: 0 }, litArea(lamp, [])), 0, "switched off");
});

test("W3: a spot's brightness is the overall light and its lights, at most 1, with no plateau", () => {
  const lamp = { kind: "point" as const, at: { x: 0, y: 0 }, radius: 30, angle: 0, spread: 360 };
  const lit = [{ l: lamp, area: litArea(lamp, []) }];
  assert.ok(Math.abs(brightness({ x: 100, y: 0 }, 0.2, lit) - 0.2) < 1e-9);
  assert.ok(Math.abs(brightness({ x: 10, y: 0 }, 0, lit) - distanceFade(1 / 3)) < 1e-9);
  assert.equal(brightness({ x: 0, y: 0 }, 0.5, lit), 1);
  const candle = { ...lamp, falloff: 24 };
  assert.ok(Math.abs(brightness({ x: 10, y: 0 }, 0, [{ l: candle, area: litArea(candle, []) }]) - distanceFade(1 / 3, 24)) < 1e-9, "a light's own falloff");
  // No plateau: with some overall light, a light still gets brighter all the way in.
  const along = [20, 15, 10, 5, 1].map((x) => brightness({ x, y: 0 }, 0.15, lit));
  assert.ok(along.every((b, i) => i === 0 || b > along[i - 1]!), along.join(" "));
});
