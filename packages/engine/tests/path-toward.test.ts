import assert from "node:assert/strict";
import test from "node:test";
import { clearPath, firstFeet, pathToward } from "../src/movement.ts";

const at = (x: number, y: number) => ({ x, y }), seg = (a: number[], b: number[]) => ({ a: at(a[0]!, a[1]!), b: at(b[0]!, b[1]!) }) as Parameters<typeof clearPath>[2][number];
const room = [seg([20, -5], [30, -5]), seg([30, -5], [30, 5]), seg([30, 5], [20, 5]), seg([20, 5], [20, -5])];

test("all the way when there's a way, round a wall when it's in the way", () => {
  assert.deepEqual(pathToward(at(0, 0), at(10, 0), []), [at(0, 0), at(10, 0)]);
  const round = pathToward(at(0, 0), at(10, 0), [seg([5, -20], [5, 4])]);
  assert.ok(round.length > 2);
  assert.deepEqual(round.at(-1), at(10, 0));
});

test("somewhere closed off: the nearest spot to it that can be reached, and nowhere when that's here", () => {
  const near = pathToward(at(0, 0), at(25, 0), room), end = near.at(-1)!;
  for (const [i, p] of near.entries()) if (i) assert.ok(clearPath(near[i - 1]!, p, room));
  const gap = Math.hypot(end.x - 25, end.y);
  assert.ok(end.x < 20 && gap >= 5.4 && gap < 6.1, `just outside the room, on this side: ${end.x}, ${end.y}`);
  assert.deepEqual(pathToward(end, at(25, 0), room), [end]);
  const seen = pathToward(at(0, 0), at(25, 0), [], (p) => p.x <= 12);
  assert.ok(seen.at(-1)!.x > 11 && seen.at(-1)!.x <= 12, "no farther than what's allowed");
});

test("its first feet are measured along the way it goes", () => {
  const path = [at(0, 0), at(10, 0), at(10, 10)];
  assert.deepEqual(firstFeet(path, 15), [at(0, 0), at(10, 0), at(10, 5)]);
  assert.deepEqual(firstFeet(path, 10), [at(0, 0), at(10, 0)]);
  assert.deepEqual(firstFeet(path, 20), path);
  assert.deepEqual(firstFeet(path, 0), [at(0, 0)]);
});
