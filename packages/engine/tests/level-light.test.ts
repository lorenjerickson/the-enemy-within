import assert from "node:assert/strict";
import { test } from "node:test";
import { isColor, litAt } from "../src/system/light.ts";
import { reached, stopping } from "../src/system/reach.ts";
import type { Area } from "../src/system/area.ts";

const at = (a: Omit<Area, "x" | "y" | "facing"> & { facing?: number }) => ({ x: 10, y: 10, facing: 0, ...a }), p = (x: number, y: number) => ({ x, y });

test("a light of any shape is brightest where it comes from and gone at its edge", () => {
  const all = { circle: [at({ shape: "circle", radius: 10 }), p(10, 10), p(15, 10), p(20.1, 10)], rectangle: [at({ shape: "rectangle", length: 20, width: 10 }), p(10, 10), p(15, 10), p(10, 15.1)], cone: [at({ shape: "cone", length: 20, width: 20 }), p(10.1, 10), p(20, 10), p(20, 15.1)], line: [at({ shape: "line", length: 20 }), p(10, 10), p(20, 10), p(20, 12)] } as const;
  for (const [is, [area, near, mid, out]] of Object.entries(all)) {
    const lit = [near, mid, out].map((x) => litAt(area, x));
    assert.ok(lit[0]! > 0.9 && lit[1]! > 0.05 && lit[1]! < lit[0]! && lit[2] === 0, `${is} ${lit}`);
    assert.ok(litAt(area, mid, 0) > litAt(area, mid, 24), `${is} fades by its number`);
  }
  assert.equal(litAt(at({ shape: "cone", length: 20, width: 20 }), p(5, 10)), 0, "nothing behind it");
  assert.ok(litAt(at({ shape: "cone", length: 20, width: 20, facing: 90 }), p(10, 20)) > 0.05, "it shines the way it faces");
});
test("a wall stops a light", () => {
  const walls = stopping([{ line: [p(14, 0), p(14, 20)], stops: true }]);
  for (const a of [at({ shape: "circle", radius: 10 }), at({ shape: "line", length: 10 })]) assert.deepEqual([litAt(a, p(13, 10), 8, reached(a, walls)) > 0, litAt(a, p(15, 10), 8, reached(a, walls))], [true, 0]);
});
test("a color is six hex digits", () => assert.deepEqual(["#ffd27f", "#FFD27F", "red", "#fff", 7].map(isColor), [true, true, false, false, false]));
