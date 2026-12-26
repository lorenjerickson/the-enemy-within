/** A drawn formula never rolls, however far down the roll is, and the formulas a system was written with aren't listed as drawn. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import { blocksOf } from "../src/system/conditions.ts";
import { drawnFormulasOf, withFormula } from "../src/system/drawn-formulas.ts";
import { copyBundle } from "../src/system/designer.ts";
import type { Bundle } from "../src/system/interpreter.ts";

test("a formula that rolls, or uses one that does, is refused", () => {
  const b = copyBundle(turnOfTheCentury, "mine", "Mine") as unknown as Bundle, own = (b as unknown as { formulas: Record<string, { expr: string }> }).formulas;
  own["luck(count)"] = { expr: "roll('1d6') + count" };
  own["moreLuck(count)"] = { expr: "luck(count) + 1" };
  own["plain(count)"] = { expr: "count + 1" };
  assert.deepEqual(["luck", "moreLuck", "plain"].map((fn) => !!blocksOf(b).find((x) => x.fn === fn)?.rolls), [true, true, false]);
  const using = (fn: string) => withFormula(b, { name: "Sum", inputs: [{ id: "count", name: "count", type: "int" }], graph: { nodes: [
    { id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "a", kind: "call", fn, x: 1, y: 0, in: [{ from: "inputs", port: "count" }] },
    { id: "s", kind: "calc", op: "+", x: 2, y: 0, in: [{ from: "a" }, { value: 1 }] }, { id: "result", kind: "result", x: 3, y: 0, in: [{ from: "s" }] }] } });
  for (const fn of ["luck", "moreLuck"]) { const r = using(fn); assert.ok(!r.ok); assert.match(r.problems.join(" "), /rolls dice, so only a rule can use it/); }
  const fine = using("plain");
  assert.ok(fine.ok, JSON.stringify(fine));
  assert.deepEqual([drawnFormulasOf(b).length, drawnFormulasOf(fine.bundle).map((f) => f.name)], [0, ["Sum"]]);
});
