import { test } from "node:test";
import assert from "node:assert/strict";
import { seenStretches } from "../src/f6b.sight.ts";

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
