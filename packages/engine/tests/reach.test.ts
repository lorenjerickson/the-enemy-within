import assert from "node:assert/strict";
import { test } from "node:test";
import { around, reached, stopping } from "../src/system/reach.ts";
import type { Area } from "../src/system/area.ts";

const at = (x: number, y: number) => ({ x, y }), line = (...p: [number, number][]) => p.map(([x, y]) => at(x, y));
const inside = (p: { x: number; y: number }, all: { x: number; y: number }[]) => all.reduce((is, a, i) => { const b = all.at(i - 1)!; return a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x ? !is : is; }, false);
const size = (all: { x: number; y: number }[]) => Math.abs(all.reduce((n, a, i) => { const b = all.at(i - 1)!; return n + b.x * a.y - a.x * b.y; }, 0)) / 2;
const round = (ps: { x: number; y: number }[] | null) => ps?.map((p) => [Math.round(p.x * 100) / 100 + 0, Math.round(p.y * 100) / 100 + 0]);
const circle = (radius: number, x = 0, y = 0): Area => ({ shape: "circle", radius, x, y, facing: 0 });
const room = line([-10, -10], [10, -10], [10, 10], [-10, 10], [-10, -10]);

test("an area fills the room it's in and no more, and is all of itself when nothing stops it", () => {
  const cut = reached(circle(30), stopping([{ line: room, stops: true }]))!;
  assert.ok(Math.abs(size(cut) - 400) < 0.01, String(size(cut)));
  assert.equal(reached(circle(30), []), null);
  assert.equal(reached(circle(5), stopping([{ line: room, stops: true }])), null, "it doesn't get to the walls");
  assert.equal(reached({ ...circle(30), x: null, y: null }, stopping([{ line: room, stops: true }])), null);
});

test("a door along a wall takes the wall's place: open lets it through, closed doesn't, and the wall is whole again without it", () => {
  const door = line([10, -2], [10, 2]), out = at(20, 0), beside = at(20, 9);
  const through = reached(circle(30), stopping([{ line: room, stops: true }, { line: door, stops: false }]))!;
  assert.deepEqual([inside(out, through), inside(beside, through)], [true, false]);
  assert.equal(inside(out, reached(circle(30), stopping([{ line: room, stops: true }, { line: door, stops: true }]))!), false);
  // A door in a wall that lets it through still stops it.
  const shut = reached(circle(30), stopping([{ line: room, stops: false }, { line: door, stops: true }]))!;
  assert.deepEqual([inside(out, shut), inside(beside, shut), inside(at(0, 25), shut)], [false, true, true]);
  // One that only crosses a wall isn't in it, and a longer one doesn't replace a shorter.
  assert.equal(stopping([{ line: room, stops: true }, { line: line([8, 0], [12, 0]), stops: false }]).length, 4);
  assert.equal(stopping([{ line: door, stops: true }, { line: room, stops: false }]).length, 1);
  // On a slant, where its ends are only to a tenth.
  assert.equal(stopping([{ line: line([0, 0], [30, 10]), stops: true }, { line: line([9, 3], [12.1, 4]), stops: false }]).length, 2);
});

test("each shape is stopped its own way", () => {
  const wall = stopping([{ line: line([10, -50], [10, 50]), stops: true }]);
  assert.deepEqual(round(reached({ shape: "line", length: 30, x: 0, y: 0, facing: 0 }, wall)), [[0, 0], [10, 0]]);
  assert.equal(reached({ shape: "line", length: 30, x: 0, y: 0, facing: 180 }, wall), null);
  assert.deepEqual(round(reached({ shape: "cone", length: 30, width: 30, x: 0, y: 0, facing: 0 }, wall)), [[0, 0], [10, -5], [10, 5]]);
  assert.ok(Math.abs(size(reached({ shape: "rectangle", length: 40, width: 20, x: 0, y: 0, facing: 0 }, wall)!) - 600) < 0.01);
  // Turned a quarter, it isn't as far across, so the wall only just isn't in it.
  assert.equal(reached({ shape: "rectangle", length: 40, width: 20, x: 0, y: 0, facing: 90 }, wall), null);
  // What crosses its edge is cut exactly there.
  const post = reached({ shape: "rectangle", length: 40, width: 20, x: 0, y: 0, facing: 0 }, stopping([{ line: line([10, 0], [10, 50]), stops: true }]))!;
  assert.ok(Math.abs(size(post) - 700) < 0.01, String(size(post)));
  assert.ok(Math.abs(size(reached(circle(20), wall)!) - (400 * Math.PI - (400 * Math.acos(0.5) - 10 * Math.sqrt(300)))) < 1.5);
});

test("one that's on a wall goes both ways from it", () => {
  const wall = line([0, -50], [0, 50]);
  assert.equal(reached(circle(20), stopping([{ line: wall, stops: true }])), null);
});

test("ground stops it at its edge, from outside and from within, and only the ground does: a door along it opens nothing", () => {
  const rock = around([at(10, -5), at(20, -5), at(20, 5), at(10, 5)]), cut = reached(circle(30), rock)!;
  assert.deepEqual([inside(at(5, 0), cut), inside(at(15, 0), cut), inside(at(25, 0), cut), inside(at(0, 25), cut)], [true, false, false, true]);
  assert.ok(Math.abs(size(reached(circle(30, 15, 0), rock)!) - 100) < 0.01, "in it, it fills it");
  const pool = around({ x: 0, y: 0, radius: 5 });
  assert.equal(pool.length, 48);
  assert.deepEqual(round(reached({ shape: "line", length: 30, x: -20, y: 0, facing: 0 }, pool)), [[-20, 0], [-5, 0]]);
});
