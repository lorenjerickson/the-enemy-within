import { test } from "node:test";
import assert from "node:assert/strict";
import { seenStretches, viewerAt } from "../src/f6b.sight.ts";

test("F6P6: another token's walk is cut to the stretches a player sees", () => {
  const path = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
  assert.equal(seenStretches(path, () => false), null, "none of it seen: not sent");
  assert.deepEqual(seenStretches(path, () => true), { path, skip: 0, seen: null, lastSeen: { x: 100, y: 0 } }, "all of it: as it is");
  // Seen from 40 to 60 ft, then from 80 ft on: it walks into view, out behind a pillar, back in.
  const cut = seenStretches(path, (p) => (p.x >= 40 && p.x <= 60) || p.x >= 80)!;
  assert.equal(cut.skip, 40, "40 ft walked out of sight first");
  assert.deepEqual(cut.seen, [[0, 20], [40, 60]]);
  assert.deepEqual([cut.path[0], cut.path[cut.path.length - 1], cut.lastSeen], [{ x: 40, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 0 }], "nothing before it came into view is sent");
  // Walking out of sight: last seen at 30 ft.
  const out = seenStretches(path, (p) => p.x <= 30)!;
  assert.deepEqual([out.skip, out.seen, out.lastSeen], [0, [[0, 30]], { x: 30, y: 0 }]);
});

test("F6P6: seen moment by moment, from where the viewer was when the other token was there", () => {
  // The viewer walks east from (0,0) to (100,0) at 10 ft/s, starting at t = 1000 ms; they stand at (100,0) after.
  const view = (p: { x: number; y: number }) => [p]; // a stand-in view: just the spot itself
  const at = viewerAt({ path: [{ x: 0, y: 0 }, { x: 100, y: 0 }], feetPerSecond: 10, startedAt: 1000 }, { x: 100, y: 0 }, view);
  assert.deepEqual([at(0).from, at(1000).from, at(6000).from, at(20000).from], [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }]);
  assert.equal(at(6000), at(6100), "each spot's view is worked out once");
  assert.deepEqual(viewerAt(null, { x: 7, y: 7 }, view)(123).from, { x: 7, y: 7 }, "standing still: where they stand");
  // Another token walks the same way 5 s later, 50 ft behind: seen only while the viewer is within 30 ft of it.
  const near = (v: { from: { x: number } }, p: { x: number }) => Math.abs(v.from.x - p.x) <= 30;
  const other = { path: [{ x: 0, y: 10 }, { x: 100, y: 10 }], fps: 10, start: 6000 };
  const cut = seenStretches(other.path, (p, d) => near(at(other.start + (d / other.fps) * 1000), p));
  assert.ok(cut && cut.skip > 0, "out of view at first: the viewer, 50 ft ahead, can't see it");
  assert.ok(cut!.seen && cut!.seen[0]![0] === 0, "it comes into view as the viewer stops ahead");
});
