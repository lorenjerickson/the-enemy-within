import { test } from "node:test";
import assert from "node:assert/strict";
import { firstStop } from "../src/walkStops.ts";
import type { Zone } from "../src/traps.ts";
import type { LevelLink } from "../src/levelLinks.ts";

// A corridor walked east from (2.5, 2.5) to (52.5, 2.5) ft.
const path = [{ x: 2.5, y: 2.5 }, { x: 52.5, y: 2.5 }];
const zone = (x: number, z: Partial<Zone> = {}): Zone & { id: string } => ({ id: "pit", area: { shape: "rect", x, y: 0, w: 1, h: 1 }, firesWhen: ["enter"], who: "", often: "once", firedFor: [], ...z });
const base = { zones: [] as (Zone & { id: string })[], links: [] as LevelLink[], token: 1, side: "party" as const };

test("a walk with nothing on the way isn't cut short", () => {
  assert.equal(firstStop(path, base), null);
});

test("a trap entered stops the walk in it, with the walk so far and the rest", () => {
  const s = firstStop(path, { ...base, zones: [zone(4)] })!; // the square from 20 to 25 ft
  assert.equal(s.cause.kind, "zone");
  assert.ok(s.at.x >= 20 && s.at.x <= 25, String(s.at.x));
  assert.deepEqual(s.done[0], path[0]);
  assert.deepEqual(s.done.at(-1), s.at);
  assert.deepEqual(s.rest, [s.at, path[1]]);
});

test("who it's for and how often: a spent one, or one for the other side, lets the walk by", () => {
  assert.equal(firstStop(path, { ...base, zones: [zone(4, { firedFor: [7] })] }), null, "once, gone off already");
  assert.equal(firstStop(path, { ...base, zones: [zone(4, { who: "hostile" })] }), null, "for the party's enemies");
  assert.ok(firstStop(path, { ...base, zones: [zone(4, { often: "always", firedFor: [1] })] }), "every time");
  assert.equal(firstStop(path, { ...base, zones: [zone(4, { firesWhen: ["end"] })] }), null, "only at the end of a move");
});

test("starting inside a zone isn't entering it (carrying on after a hold)", () => {
  assert.equal(firstStop([{ x: 22.5, y: 2.5 }, { x: 52.5, y: 2.5 }], { ...base, zones: [zone(4)] }), null);
});

test("a level link reached stops the walk on it", () => {
  const link: LevelLink = { id: 1, kind: "staircase", x1: 6, y1: 0, x2: 6, y2: 0, targetLevelId: 2 }; // the square from 30 to 35 ft
  const s = firstStop(path, { ...base, links: [link] })!;
  assert.equal(s.cause.kind, "link");
  assert.ok(s.at.x >= 30 && s.at.x <= 35, String(s.at.x));
});

test("someone coming into view stops it; someone seen from the start doesn't", () => {
  const sees = (at: { x: number }) => (at.x >= 40 ? ["guard", "wren"] : ["wren"]);
  const s = firstStop(path, { ...base, sees })!;
  assert.deepEqual(s.cause, { kind: "seen", who: ["guard"] });
  assert.equal(s.at.x, 40);
});
