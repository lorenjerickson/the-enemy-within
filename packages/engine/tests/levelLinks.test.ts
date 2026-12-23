import { test } from "node:test";
import assert from "node:assert/strict";
import { arrivalSpot, inLink, linkEntered, type LevelLink } from "../src/levelLinks.ts";

// G1: a link is the rectangle drawn, in feet; a point is a token's centre.
const link = (l: Partial<LevelLink> = {}): LevelLink => ({ id: 1, kind: "staircase", x1: 15, y1: 10, x2: 25, y2: 15, targetLevelId: 9, ...l });

test("a token stands in a link when its centre is in the drawn rectangle", () => {
  assert.equal(inLink(link(), { x: 17.5, y: 12.5 }), true);
  assert.equal(inLink(link(), { x: 25, y: 15 }), true, "on its edge");
  assert.equal(inLink(link(), { x: 27.5, y: 12.5 }), false);
  assert.equal(inLink(link(), { x: 17.5, y: 17.5 }), false);
});

test("a link is the size it's drawn: 3 ft across is 3 ft, not widened to 5", () => {
  const narrow = link({ x1: 10, y1: 0, x2: 13, y2: 10 });
  assert.equal(inLink(narrow, { x: 12.9, y: 5 }), true);
  assert.equal(inLink(narrow, { x: 13.5, y: 5 }), false);
  assert.equal(linkEntered([narrow], { x: 8, y: 5 }, { x: 11, y: 5 })?.id, 1);
});

test("only a step coming into a link enters it", () => {
  const links = [link({ id: 1, kind: "wall" }), link({ id: 2 })];
  assert.equal(linkEntered(links, { x: 12.5, y: 12.5 }, { x: 17.5, y: 12.5 })?.id, 2);
  assert.equal(linkEntered(links, { x: 17.5, y: 12.5 }, { x: 22.5, y: 12.5 }), undefined); // moving within it
  assert.equal(linkEntered([link({ targetLevelId: null })], { x: 12.5, y: 12.5 }, { x: 17.5, y: 12.5 }), undefined);
});

test("arrival is in the middle of the link leading back, else nowhere", () => {
  assert.deepEqual(arrivalSpot(5, [link({ x1: 40, y1: 35, x2: 35, y2: 40, targetLevelId: 5 })]), { x: 37.5, y: 37.5 });
  assert.equal(arrivalSpot(5, [link({ targetLevelId: 6 })]), null, "no link back: nowhere to arrive");
});
