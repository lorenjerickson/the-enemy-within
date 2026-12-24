import { test } from "node:test";
import assert from "node:assert/strict";
import { ALLEGIANCES, relation, type Allegiance } from "../src/sides.ts";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import { loadSystem } from "../src/system/interpreter.ts";

type C = { name: string; allegiance: Allegiance; hiding: { stealth: number } | null };
const named = (xs: unknown) => (xs as C[]).map((c) => c.name);
const being = (name: string, allegiance: Allegiance, hidden = false): C => ({ name, allegiance, hiding: hidden ? { stealth: 12 } : null });
const sys = (all: C[] = [], near = true) => loadSystem(turnOfTheCentury, { creatures: () => all, adjacent: () => near, sees: () => near, inView: (_: C, by: C[]) => near && by.length > 0 } as never);

for (const me of ALLEGIANCES) for (const other of ALLEGIANCES)
  test(`the bundle's relation: how ${me} regards ${other} is today's rule`, () => assert.equal(sys().formula("relation")(me, other), relation(me, other)));

test("a side the table doesn't name is an enemy to any other side, as today", () => {
  for (const [a, b] of [["pirates", "party"], ["party", "pirates"], ["pirates", "pirates"]] as unknown as [Allegiance, Allegiance][]) assert.equal(sys().formula("relation")(a, b), relation(a, b));
});

test("enemies are the other side: not friends, not bystanders, not oneself", () => {
  const me = being("me", "party"), all = [me, being("friend", "party"), being("rat", "hostile"), being("bystander", "neutral")];
  assert.deepEqual(named(sys(all).formula("enemies")(me)), ["rat"]);
  assert.deepEqual(named(sys(all).formula("enemies")(all[2])), ["me", "friend"]);
  assert.deepEqual(sys(all).formula("enemies")(all[3]), []);
});

test("Enemy is adjacent and Seen by an enemy find an enemy, and only an enemy", () => {
  const me = being("me", "party"), rat = [me, being("rat", "hostile")], friends = [me, being("friend", "party"), being("bystander", "neutral")];
  for (const f of ["enemyAdjacent", "seenByEnemy"]) {
    assert.equal(sys(rat).formula(f)(me), true, f);
    assert.equal(sys(rat, false).formula(f)(me), false, f);
    assert.equal(sys(friends).formula(f)(me), false, f);
  }
});

test("Can see: a hidden friend is seen, a hidden enemy or bystander isn't", () => {
  const me = being("me", "party"), can = (c: C, near = true) => sys([], near).formula("canSee")(me, c);
  assert.equal(can(being("friend", "party", true)), true);
  assert.equal(can(being("rat", "hostile", true)), false);
  assert.equal(can(being("bystander", "neutral", true)), false);
  assert.equal(can(being("rat", "hostile")), true);
  assert.equal(can(being("friend", "party", true), false), false);
});
