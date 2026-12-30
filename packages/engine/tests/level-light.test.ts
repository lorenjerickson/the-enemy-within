import assert from "node:assert/strict";
import { test } from "node:test";
import { DOES, type Effect, isColor, lightNow, litAt } from "../src/system/light.ts";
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

const over = (effects: Effect[], more = {}) => Array.from({ length: 400 }, (_, i) => lightNow({ id: "lamp", color: "#ff0000", fades: 8, effects, ...more }, 1_700_000_000_000 + i * 37)), range = (all: number[]) => [Math.min(...all), Math.max(...all)] as const;
test("a light with no effects doesn't move, and each effect moves its own part and nothing else, by no more than it says", () => {
  const still = { strength: 1, reach: 1, fades: 8, color: "#ff0000" };
  assert.ok(over([]).every((n) => assert.deepEqual(n, still) === undefined));
  const moves: Record<string, keyof typeof still> = { dims: "strength", off: "strength", reach: "reach", fades: "fades", color: "color" };
  for (const does of DOES) for (const steady of [false, true]) {
    const all = over([{ does, steady, colors: ["#0000ff"] }]), mine = moves[does]!;
    assert.ok(new Set(all.map((n) => n[mine])).size > 1, `${does} moves`);
    for (const n of all) assert.deepEqual({ ...n, [mine]: still[mine] }, still, does);
  }
  const [low, high] = range(over([{ does: "dims", amount: 0.3, rate: 5 }]).map((n) => n.strength));
  assert.ok(low >= 0.7 && low < 0.75 && high <= 1 && high > 0.95, `${low} ${high}`);
  assert.ok(range(over([{ does: "fades", amount: 1, rate: 9 }]).map((n) => n.fades))[1] <= 24);
});
test("off is off for as much of the time as it says, in a beat or at random", () => {
  for (const steady of [false, true]) { const all = over([{ does: "off", amount: 0.4, rate: 7, takes: 0, steady }]).map((n) => n.strength), off = all.filter((x) => x === 0).length / all.length; assert.ok(all.every((x) => x === 0 || x === 1) && Math.abs(off - 0.4) < 0.1, `${steady} ${off}`); }
  assert.ok(over([{ does: "off", amount: 1, steady: true }]).every((n) => n.strength === 0));
  assert.ok(over([{ does: "off", amount: 0, steady: true }]).every((n) => n.strength === 1));
});
test("a beat goes back and forth, colors take turns, and one that's told not to change doesn't", () => {
  const at = (e: Effect, s: number) => lightNow({ id: "x", color: "#ff0000", effects: [e] }, s * 1000), turns: Effect = { does: "color", rate: 1, takes: 0, steady: true, colors: ["#00ff00", "#0000ff"] };
  assert.deepEqual([0.5, 1.5, 2.5, 3.5].map((s) => at(turns, s).color), ["#ff0000", "#00ff00", "#0000ff", "#ff0000"]);
  assert.equal(at({ ...turns, amount: 0.5 }, 1.5).color, "#808000");
  assert.deepEqual([0.5, 1.5, 2.5].map((s) => at({ does: "reach", amount: 0.5, rate: 1, takes: 0, steady: true }, s).reach), [1, 0.5, 1]);
  assert.equal(at({ does: "reach", amount: 0.5, rate: 1, takes: 1, steady: true }, 1.5).reach, 0.75, "halfway there");
  assert.deepEqual([at({ does: "dims", rate: 0 }, 3).strength, at({ does: "color" }, 3).color], [1, "#ff0000"]);
});
test("effects add up, everyone sees the same, and two lights don't move together", () => {
  const e: Effect[] = [{ does: "dims", amount: 0.5, rate: 1, takes: 0, steady: true }, { does: "dims", amount: 0.5, rate: 1, takes: 0, steady: true }], one: Effect[] = [{ does: "dims" }];
  assert.equal(lightNow({ id: "x", effects: e }, 1500).strength, 0.25);
  assert.deepEqual(over(one), over(one));
  assert.notDeepEqual(over(one), over(one, { id: "other" }));
});
