import { test } from "node:test";
import assert from "node:assert/strict";
import { afterRemoving, chainOrder, professionLine, rankLine, rankProblems, wouldLoop } from "../src/rankCard.ts";

test("a rank's line reads its modifiers, starting items and actions", () => {
  assert.equal(
    rankLine({ modifiers: [{ target: "attribute:intellect", value: "+1" }, { target: "damage", value: "1d4" }, { target: "movement:running", value: "+5" }], items: ["Badge", "Notebook"], actions: [{ action: { name: "Arrest" } }] }),
    "+1 Intellect, 1d4 damage, +5 Running. Starts with: Badge, Notebook. Actions: Arrest.",
  );
  assert.equal(rankLine({ modifiers: [], items: [], actions: [] }), "Gives nothing yet.");
  assert.equal(professionLine(["Beat Cop", "Detective"]), "Ranks: Beat Cop, Detective.");
  assert.equal(professionLine([]), "No ranks yet.");
});

test("an unknown target or a value that isn't a number or dice is a problem", () => {
  assert.deepEqual(rankProblems({ modifiers: [{ target: "attribute:might", value: "+2" }, { target: "save", value: "1d4" }] }), []);
  assert.deepEqual(rankProblems({ modifiers: [{ target: "skill:juggling", value: "lots" }] }), [
    `there's nothing called "skill:juggling" for a modifier to change`,
    `the modifier "lots" isn't a number or dice (like +1 or 1d4)`,
  ]);
});

const chain = [
  { id: "cop", follows: [] },
  { id: "det", follows: ["cop"] },
  { id: "sgt", follows: ["cop"] },
  { id: "insp", follows: ["det", "sgt"] },
];

test("a rank can't follow itself or a rank after it", () => {
  assert.ok(wouldLoop("cop", ["cop"], chain));
  assert.ok(wouldLoop("cop", ["insp"], chain));
  assert.ok(!wouldLoop("insp", ["cop"], chain));
  assert.ok(!wouldLoop("new", ["insp"], chain));
});

test("removing a rank keeps the chain; the order puts every rank after those it follows", () => {
  assert.deepEqual(afterRemoving("det", chain), [{ id: "insp", follows: ["cop", "sgt"] }]);
  assert.deepEqual(afterRemoving("cop", chain), [{ id: "det", follows: [] }, { id: "sgt", follows: [] }]);
  assert.deepEqual(chainOrder([chain[3]!, chain[1]!, chain[0]!, chain[2]!]).map((r) => r.id), ["cop", "det", "sgt", "insp"]);
});
