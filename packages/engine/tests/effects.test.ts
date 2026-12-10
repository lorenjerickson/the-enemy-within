import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NEW_EFFECT_LIFECYCLE, afterResist, blindRangeOf, describeDuration, forRounds, durationRounds, combineResist, describeEffect, describeLifecycle, describeModifier, extrasOf, afterLeaving, halved, lingers, reapplied, takeOffRounds,
  resistsOf, restrictionsOf, rollChanges, savePct, seesThem, sensesFrom, unseenModes, type Effect, type Modifier,
} from "../src/effects.ts";
import { Duration } from "@wanderlust/domain";

export const anEffect = (id: number, modifiers: Modifier[], extra: Partial<Effect> = {}): Effect => ({
  id, name: `Cond ${id}`, description: "", ...NEW_EFFECT_LIFECYCLE, ...forRounds(3),
  modifiers, ...extra,
});

test("resistances: immune wins, resistant and vulnerable cancel", () => {
  assert.equal(combineResist(undefined), null);
  assert.equal(combineResist(["resistant", "immune", "vulnerable"]), "immune");
  assert.equal(combineResist(["resistant", "vulnerable"]), null);
  assert.equal(combineResist(["resistant", "resistant"]), "resistant");
  assert.equal(afterResist(7, "resistant"), 3);
  assert.equal(afterResist(7, "vulnerable"), 14);
  assert.equal(afterResist(7, "immune"), 0);
  assert.equal(afterResist(7, null), 7);
  assert.deepEqual(resistsOf([{ kind: "resist", damageType: "fire", level: "resistant" }, { kind: "resist", damageType: "fire", level: "vulnerable" }]), { fire: ["resistant", "vulnerable"] });
});

test("restrictions: forbids by step kind, autofail saves, sparing the source", () => {
  const r = restrictionsOf([{ kind: "forbid", what: "actions" }, { kind: "forbid", what: "attack-source" }, { kind: "autofail", save: "might" }], "Hypnotized", 7);
  assert.equal(r.forbid.action, "Hypnotized");
  assert.equal(Object.keys(r.forbid).length, 1);
  assert.deepEqual(r.spare, [7]);
  assert.deepEqual(r.autofail, ["might"]);
  restrictionsOf([{ kind: "forbid", what: "actions" }, { kind: "forbid", what: "movement" }], "Stunned", null, r);
  assert.equal(r.forbid.action, "Hypnotized", "the first reason sticks");
  assert.equal(r.forbid.movement, "Stunned");
});

test("extras: dealing on their hits, taking from the one who put it on", () => {
  const x = extrasOf([{ kind: "extra", value: "1d6", damageType: "fire", when: "dealing" }, { kind: "extra", value: "1d4", damageType: "necrotic", when: "taking" }], "Hex", 4);
  assert.deepEqual(x.dealing, [{ value: "1d6", damageType: "fire", name: "Hex" }]);
  assert.deepEqual(x.taking, [{ value: "1d4", damageType: "necrotic", name: "Hex", from: 4 }]);
});

test("senses: best darkvision under the lowest cap, shortest blindness", () => {
  const s = sensesFrom([{ kind: "sense", sense: "darkvision", range: 60 }, { kind: "sense", sense: "darkvision", range: 120 }, { kind: "cap", target: "darkvision", value: 30 }]);
  assert.equal(s.darkvision, 30);
  assert.equal(s.blind, false);
  assert.equal(s.blindRange, blindRangeOf(Infinity));
  const blind = sensesFrom([{ kind: "sense", sense: "blind", range: 10 }, { kind: "sense", sense: "blind" }]);
  assert.ok(blind.blind);
  assert.equal(blind.blindRange, 1.5, "5 ft: the squares around them");
  assert.equal(blindRangeOf(10), 2.5);
});

test("invisibility: who sees whom, and what it does to attack rolls", () => {
  const plain = sensesFrom([]), invisible = sensesFrom([{ kind: "sense", sense: "invisible" }]), seer = sensesFrom([{ kind: "sense", sense: "seeinvisible" }]);
  assert.ok(!seesThem(plain, invisible));
  assert.ok(seesThem(seer, invisible));
  assert.deepEqual(unseenModes(invisible, plain), ["advantage"]);
  assert.deepEqual(unseenModes(plain, invisible), ["disadvantage"]);
  assert.deepEqual(unseenModes(plain, plain), []);
});

test("savePct: set percentage, else half or nothing", () => {
  assert.equal(savePct({}), 50);
  assert.equal(savePct({ saveHalves: false }), 0);
  assert.equal(savePct({ savePct: 25, saveHalves: false }), 25);
});

test("reapplying: refresh starts its rounds over", () => {
  const c = anEffect(1, [{ kind: "boost", target: "defense", value: "-2" }]);
  const once = reapplied([], c, 3, null);
  assert.equal(once.list.length, 1);
  const worn = [{ ...once.list[0], roundsLeft: 1 }];
  const again = reapplied(worn, c, 3, 9);
  assert.equal(again.list.length, 1);
  assert.equal(again.list[0].roundsLeft, 3);
  assert.equal(again.list[0].by, 9);
});

test("reapplying: ignore leaves it be; stack adds up to the limit, then renews the oldest", () => {
  const ignore = anEffect(2, [], { reapply: "ignore" });
  const first = reapplied([], ignore, 3, null).list;
  assert.deepEqual(reapplied(first, ignore, 5, null), { list: first, applied: false });

  const stack = anEffect(3, [], { reapply: "stack", stackLimit: 2 });
  let list = reapplied([], stack, 3, null).list;
  list = reapplied(list.map((a) => ({ ...a, roundsLeft: 1 })), stack, 3, null).list;
  assert.deepEqual(list.map((a) => a.roundsLeft), [1, 3]);
  list = reapplied(list, stack, 4, null).list;
  assert.deepEqual(list.map((a) => a.roundsLeft).sort(), [3, 4], "the one with fewest rounds left started over");
});

test("reapplying leaves an aura's copy alone", () => {
  const c = anEffect(4, []);
  const list = reapplied([{ effect: c, roundsLeft: 0, by: 2, aura: 2 }], c, 3, null).list;
  assert.equal(list.length, 2);
});

test("lingers: an instant heal doesn't stay; anything ongoing does", () => {
  assert.ok(!lingers(anEffect(6, [{ kind: "periodic", value: "1d4", heal: false, damageType: "poison" }], { duration: "instant" })), "an instant effect doesn't stay (E6-3)");
  assert.ok(lingers(anEffect(6, [{ kind: "periodic", value: "1d4", heal: false, damageType: "poison" }], { duration: "permanent" })));
  assert.ok(!lingers(anEffect(5, [{ kind: "instant", value: "1d10", heal: true, damageType: "" }])));
  assert.ok(!lingers(anEffect(5, [{ kind: "temphp", value: "5" }])));
  assert.ok(lingers(anEffect(5, [{ kind: "periodic", value: "1d2", heal: false, damageType: "poison" }])));
});

test("rollChanges turns modifiers into status pieces", () => {
  const r = rollChanges([
    { kind: "boost", target: "attack", value: "+1" },
    { kind: "roll", roll: "attack", mode: "disadvantage" },
    { kind: "set", target: "attribute:might", value: 19 },
    { kind: "multiply", target: "damage", factor: 2 },
    { kind: "crit", range: 19 },
    { kind: "cap", target: "attribute:might", value: 8 },
    { kind: "cap", target: "darkvision", value: 0 },
  ]);
  assert.deepEqual(r.boosts, [{ target: "attack", value: "+1" }]);
  assert.deepEqual(r.grants, [{ roll: "attack", mode: "disadvantage" }]);
  assert.deepEqual(r.sets, [{ target: "attribute:might", value: 19 }]);
  assert.deepEqual(r.factors, [{ target: "damage", factor: 2 }]);
  assert.deepEqual(r.tweaks, [{ kind: "crit", range: 19 }]);
  assert.deepEqual(r.caps, [{ target: "attribute:might", value: 8 }], "darkvision caps are senses, not statuses");
});

test("descriptions read like the handbook", () => {
  assert.equal(describeModifier({ kind: "periodic", value: "1d2", heal: false, damageType: "poison" }), "1d2 poison damage a round");
  assert.equal(describeModifier({ kind: "forbid", what: "reactions" }), "can't react");
  assert.equal(describeModifier({ kind: "speed", factor: 0.5 }), "half speed");
  assert.equal(describeModifier({ kind: "resist", damageType: "fire", level: "immune" }), "immune to fire");
  assert.equal(describeModifier({ kind: "resist", damageType: "cold", level: "resistant" }), "resistant to cold");
  assert.equal(describeLifecycle({ ...NEW_EFFECT_LIFECYCLE, duration: { n: 1, unit: "rounds" }, saveAttr: "fortitude", saveDc: 13, saveAction: true }), "1 round · Fortitude DC 13 each round (or as an action) ends it");
  const poisoned = anEffect(7, [{ kind: "periodic", value: "1d2", heal: false, damageType: "poison" }], { ...forRounds(6), saveAttr: "fortitude", saveDc: 12 });
  assert.equal(describeEffect(poisoned), "1d2 poison damage a round · 6 rounds · Fortitude DC 12 each round ends it");
  assert.equal(describeEffect(anEffect(8, [{ kind: "instant", value: "1d10", heal: true, damageType: "" }])), "heals 1d10");
});

test("durations (E6): rounds as written, clock units in 6 s rounds rounded up; instant 0, permanent null; in words", () => {
  assert.equal(durationRounds({ n: 3, unit: "rounds" }), 3);
  assert.equal(durationRounds({ n: 1, unit: "minutes" }), 10);
  assert.equal(durationRounds({ n: 7, unit: "seconds" }), 2);
  assert.equal(durationRounds({ n: 3, unit: "days" }), 43200);
  assert.equal(durationRounds("instant"), 0);
  assert.equal(durationRounds("permanent"), null);
  assert.deepEqual([describeDuration("instant"), describeDuration("permanent"), describeDuration({ n: 1, unit: "minutes" }), describeDuration({ n: 3, unit: "rounds" })], ["instant", "permanent", "1 minute", "3 rounds"]);
  assert.ok(Duration.safeParse({ n: 2, unit: "weeks" }).success && !Duration.safeParse({ n: 0, unit: "days" }).success && !Duration.safeParse({ n: 1, unit: "months" }).success);
});

test("putting a stacking effect on again past its limit replaces the one with fewest rounds left; a permanent one has the most (E6-3)", () => {
  const c = anEffect(9, [], { reapply: "stack", stackLimit: 2 });
  const list = [{ effect: c, roundsLeft: null, by: null }, { effect: c, roundsLeft: 2, by: null }];
  const r = reapplied(list, c, 5, null);
  assert.deepEqual(r.list.map((a) => a.roundsLeft), [null, 5]);
});

test("passing time past what's ticked comes off every countdown at once: what runs out wears off; permanent and aura ones stay (E6-3)", () => {
  const c = anEffect(3, []);
  const on = new Map([[1, [{ effect: { ...c, name: "Day-long" }, roundsLeft: 14400, by: null }, { effect: { ...c, name: "Week-long" }, roundsLeft: 100800, by: null }, { effect: c, roundsLeft: null, by: null }, { effect: c, roundsLeft: null, by: 2, aura: 2 }]]]);
  const log = takeOffRounds(on, 3 * 14400, () => "T1");
  assert.deepEqual(log, ["Day-long wears off T1."]);
  assert.deepEqual(on.get(1)!.map((a) => a.roundsLeft), [100800 - 3 * 14400, null, null]);
});

test("a save that halves an effect halves it in rounds, rounded down, at least 1; instant and permanent stay (E6-3)", () => {
  assert.deepEqual(halved({ n: 3, unit: "rounds" }), { n: 1, unit: "rounds" });
  assert.deepEqual(halved({ n: 1, unit: "rounds" }), { n: 1, unit: "rounds" });
  assert.deepEqual(halved({ n: 1, unit: "minutes" }), { n: 5, unit: "rounds" });
  assert.deepEqual([halved("permanent"), halved("instant")], ["permanent", "instant"]);
});

test("what's left as someone leaves an aura or area: 'runs' keeps it with its own duration (permanent stays); 'ends', no answer or instant: nothing (E6-5c)", () => {
  const c = anEffect(4, []);
  assert.deepEqual(afterLeaving({ effect: c, roundsLeft: null, by: 2, aura: 2, whenEnds: "runs" }), { effect: c, roundsLeft: 3, by: 2 });
  assert.equal(afterLeaving({ effect: { ...c, duration: "permanent" }, roundsLeft: null, by: 2, area: 9, whenEnds: "runs" })?.roundsLeft, null);
  assert.equal(afterLeaving({ effect: c, roundsLeft: null, by: 2, aura: 2, whenEnds: "ends" }), null);
  assert.equal(afterLeaving({ effect: { ...c, duration: "instant" }, roundsLeft: null, by: 2, aura: 2, whenEnds: "runs" }), null);
});
