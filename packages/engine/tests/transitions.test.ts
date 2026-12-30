import assert from "node:assert/strict";
import { test } from "node:test";
import { comesOut, type Transition } from "../src/system/transitions.ts";

const t = (id: string, on: string, to: string | null, x: number | null, both = true): Transition => ({ id, on, to, both, at: x === null ? null : { x, y: 10 } });

test("one that goes both ways comes out at the nearest one there that leads back", () => {
  const down = t("down", "street", "cellar", 50), near = t("near", "cellar", "street", 60), all = [down, t("far", "cellar", "street", 10), near, t("attic", "cellar", "attic", 50), t("nowhere", "cellar", "street", null)];
  assert.deepEqual(comesOut(down, all), { at: { x: 60, y: 10 }, by: "near" });
  assert.deepEqual(comesOut(near, all), { at: { x: 50, y: 10 }, by: "down" });
});
test("the way back is missing when nothing there leads back both ways", () => {
  const down = t("down", "street", "cellar", 50);
  assert.equal(comesOut(down, [down]), "missing");
  assert.equal(comesOut(down, [down, t("chute", "cellar", "street", 50, false)]), "missing");
});
test("one way comes out at the same position, whatever leads back", () => assert.deepEqual(comesOut(t("chute", "street", "cellar", 50, false), [t("up", "cellar", "street", 60)]), { at: { x: 50, y: 10 } }));
test("one that leads nowhere yet, or isn't anywhere, comes out nowhere", () => assert.deepEqual([comesOut(t("a", "street", null, 5), []), comesOut(t("a", "street", "cellar", null), [])], [null, null]));
test("on one level, one of a pair comes out at the other and never at itself", () => { const a = t("a", "maze", "maze", 5), b = t("b", "maze", "maze", 80); assert.deepEqual([comesOut(a, [a, b]), comesOut(a, [a])], [{ at: { x: 80, y: 10 }, by: "b" }, "missing"]); });
