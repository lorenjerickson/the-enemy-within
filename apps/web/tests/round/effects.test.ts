import { test } from "node:test";
import assert from "node:assert/strict";
import { act, attack, anEffect, fighter, gear, move, mover, resolve } from "./harness";
import { saveToEnd, tickEffectInstances, SaveNeeded } from "@/lib/resolveRound";
import type { EffectInstance } from "@tew/engine/effects";
import { forRounds, landingRounds } from "@tew/engine/effects";

const poisoned = (extra = {}) => anEffect(1, "Poisoned", [{ kind: "periodic", value: "2", heal: false, damageType: "poison" }], { ...forRounds(3), saveAttr: "fortitude", saveDc: 12, ...extra });
const on = (c: ReturnType<typeof anEffect>, left = landingRounds(c), by: number | null = null): EffectInstance => ({ effect: c, roundsLeft: left, by });

test("damage over time ticks at the end of the round, a round comes off, then the save", () => {
  const r = resolve([mover(2, { col: 0, row: 0 })], { 2: fighter({ save: 5 }) }, { effectInstances: { 2: [on(poisoned())] } });
  assert.equal(r.hp.get(2), 18);
  assert.equal(r.effectInstances.get(2)?.[0].roundsLeft, 2);
  assert.match(r.at(6), /Poisoned deals T2 2 poison damage; 18 left/);
  assert.match(r.at(6), /fails to shake off Poisoned \(5 vs DC 12\)/);
});

test("a permanent effect doesn't count down; its save to shake it off still rolls (E6-3)", () => {
  const r = resolve([mover(2, { col: 0, row: 0 })], { 2: fighter({ save: 5 }) }, { effectInstances: { 2: [on(poisoned({ duration: "permanent" }))] } });
  assert.equal(r.effectInstances.get(2)?.[0].roundsLeft, null);
  assert.match(r.at(6), /fails to shake off Poisoned \(5 vs DC 12\)\./);
  const saved = resolve([mover(2, { col: 0, row: 0 })], { 2: fighter({ save: 15 }) }, { effectInstances: { 2: [on(poisoned({ duration: "permanent" }))] } });
  assert.equal(saved.effectInstances.get(2)?.length ?? 0, 0, "one successful save shakes it off");
});

test("a successful save at the end of the round ends it", () => {
  const r = resolve([mover(2, { col: 0, row: 0 })], { 2: fighter({ save: 15 }) }, { effectInstances: { 2: [on(poisoned())] } });
  assert.deepEqual(r.effectInstances.get(2), []);
  assert.match(r.text, /shakes off Poisoned/);
});

test("the last round wears off without a save", () => {
  const r = resolve([mover(2, { col: 0, row: 0 })], { 2: fighter({ save: 1 }) }, { effectInstances: { 2: [on(poisoned(), 1)] } });
  assert.deepEqual(r.effectInstances.get(2), []);
  assert.match(r.text, /Poisoned wears off T2/);
});

test("a player's save to end an effect waits for their roll", () => {
  assert.throws(() => resolve([mover(2, { col: 0, row: 0 })], { 2: fighter() }, { effectInstances: { 2: [on(poisoned())] }, rollers: [2] }), SaveNeeded);
  const r = resolve([mover(2, { col: 0, row: 0 })], { 2: fighter() }, { effectInstances: { 2: [on(poisoned())] }, rollers: [2], decisions: { "end:6:Poisoned:2": 14 } });
  assert.deepEqual(r.effectInstances.get(2), []);
});

test("one successful save always shakes an effect off", () => {
  const a = on(poisoned());
  assert.equal(saveToEnd(a, fighter({ save: 15 }), "T2").ended, true);
  assert.deepEqual(saveToEnd(a, fighter({ save: 5 }), "T2"), { ended: false, line: "T2 fails to shake off Poisoned (5 vs DC 12)." });
  const f = fighter({ save: 15 });
  assert.equal(saveToEnd(on(poisoned({ saveAttr: "" })), f, "T2").line, "", "no save, nothing to roll");
});

test("tickEffectInstances: healing over time stops at full health", () => {
  const regen = anEffect(2, "Regenerating", [{ kind: "periodic", value: "5", heal: true, damageType: "" }], { ...forRounds(3) });
  const hp = new Map([[1, 18]]), f = fighter({ hp: 20 }), log: string[] = [];
  const effectsOn = new Map([[1, [on(regen)]]]);
  tickEffectInstances(effectsOn, { hp, fighters: new Map([[1, f]]), down: new Set(), nameOf: () => "T1", log, sec: 6, hurt: () => 0 });
  assert.equal(hp.get(1), 20);
  assert.equal(effectsOn.get(1)?.[0].roundsLeft, 2);
});

test("tickEffectInstances: resistance cuts periodic damage, and 0 health is down", () => {
  const hp = new Map([[1, 3]]), down = new Set<number>(), log: string[] = [];
  const burn = anEffect(3, "Burn", [{ kind: "periodic", value: "8", heal: false, damageType: "fire" }], { ...forRounds(3) });
  tickEffectInstances(new Map([[1, [on(burn)]]]), { hp, fighters: new Map([[1, fighter({}, { resist: { fire: ["resistant"] } })]]), down, nameOf: () => "T1", log, sec: 6, hurt: () => 0 });
  assert.equal(hp.get(1), 0);
  assert.ok(down.has(1));
  assert.match(log.join("\n"), /resistant: 4 of 8/);
});

test("tickEffectInstances: a save against damage over time leaves its share", () => {
  const hp = new Map([[1, 20]]), log: string[] = [];
  const acid = anEffect(4, "Acid", [{ kind: "periodic", value: "10", heal: false, damageType: "acid", saveAttr: "agility", saveDc: 12, savePct: 30 }], { ...forRounds(3) });
  tickEffectInstances(new Map([[1, [on(acid)]]]), { hp, fighters: new Map([[1, fighter({ save: 15 })]]), down: new Set(), nameOf: () => "T1", log, sec: 6, hurt: () => 0 });
  assert.equal(hp.get(1), 17);
  assert.match(log[0], /30%/);
});

test("hurt by damage over time, effects that end when hurt end", () => {
  const asleep = anEffect(5, "Asleep", [{ kind: "forbid", what: "actions" }], { ...forRounds(5), endsOnDamage: true });
  const hp = new Map([[1, 20]]), log: string[] = [];
  const effectsOn = new Map([[1, [on(poisoned({ saveAttr: "" })), on(asleep)]]]);
  tickEffectInstances(effectsOn, { hp, fighters: new Map([[1, fighter()]]), down: new Set(), nameOf: () => "T1", log, sec: 6, hurt: () => 0 });
  assert.deepEqual(effectsOn.get(1)?.map((a) => a.effect.name), ["Poisoned"]);
  assert.match(log.join("\n"), /no longer asleep \(hurt\)/);
});

test("a hit puts an action's effects on the target; a save as it lands can negate it", () => {
  const weak = anEffect(6, "Weakened", [{ kind: "boost", target: "attack", value: "-2" }], { ...forRounds(2), applySaveAttr: "fortitude", applySaveDc: 13 });
  const use = gear({ name: "Venom bite", statuses: { minutes: 0.2, target: { source: "Venom bite", boosts: [], grants: [], effects: [weak] } } });
  const failed = resolve([mover(1, { col: 0, row: 0 }, [attack(2, { use })]), mover(2, { col: 1, row: 0 })], { 1: fighter(), 2: fighter({ save: 5 }) });
  assert.ok(failed.effectInstances.get(2)?.some((a) => a.effect.name === "Weakened"));
  assert.match(failed.text, /fails to resist Weakened/);
  const resisted = resolve([mover(1, { col: 0, row: 0 }, [attack(2, { use })]), mover(2, { col: 1, row: 0 })], { 1: fighter(), 2: fighter({ save: 15 }) });
  assert.ok(!resisted.effectInstances.get(2)?.some((a) => a.effect.name === "Weakened"));
  assert.match(resisted.text, /T2 resists Weakened/);
});

test("an effect put on mid-round counts straight away: Stunned stops the rest of their round", () => {
  const stun = anEffect(7, "Stunned", [{ kind: "forbid", what: "actions" }], { ...forRounds(1) });
  const use = gear({ name: "Stun baton", seconds: 1, statuses: { minutes: 0.1, target: { source: "Stun baton", boosts: [], grants: [], effects: [stun] } } });
  const r = resolve([mover(1, { col: 0, row: 0 }, [attack(2, { use })]), mover(2, { col: 1, row: 0 }, [attack(1, { use: gear({ seconds: 3 }) })])], { 1: fighter({ dmg: 1 }), 2: fighter() });
  assert.equal(r.hp.get(1), 20);
  assert.match(r.text, /T2 can't (use Strike|attack) \(Stunned\)|interrupted/);
});

test("invisibility ends when they attack", () => {
  const invisible = anEffect(8, "Invisible", [{ kind: "sense", sense: "invisible" }], { ...forRounds(10), endsOnAttack: true });
  const r = resolve([mover(1, { col: 0, row: 0 }, [attack(2)]), mover(2, { col: 1, row: 0 })], { 1: fighter(), 2: fighter() }, { effectInstances: { 1: [on(invisible)] } });
  assert.deepEqual(r.effectInstances.get(1), []);
  assert.match(r.text, /T1 is no longer invisible \(they attacked\)/);
});

test("attacking unseen gives advantage; attacking someone you can't see, disadvantage", () => {
  const invisible = anEffect(8, "Invisible", [{ kind: "sense", sense: "invisible" }], { ...forRounds(10) });
  const sneak = fighter();
  resolve([mover(1, { col: 0, row: 0 }, [attack(2)]), mover(2, { col: 1, row: 0 })], { 1: sneak, 2: fighter() }, { effectInstances: { 1: [on(invisible)] } });
  assert.deepEqual(sneak.attacks[0].more, ["advantage"]);
  const blindly = fighter();
  resolve([mover(1, { col: 0, row: 0 }, [attack(2)]), mover(2, { col: 1, row: 0 })], { 1: blindly, 2: fighter() }, { effectInstances: { 2: [on(invisible)] } });
  assert.deepEqual(blindly.attacks[0].more, ["disadvantage"]);
});

test("in the dark, only darkvision sees", () => {
  const plain = fighter();
  resolve([mover(1, { col: 0, row: 0 }, [attack(2)], { attackRange: 10 }), mover(2, { col: 5, row: 0 })], { 1: plain, 2: fighter() }, { lit: () => false });
  assert.ok(plain.attacks[0].more.includes("disadvantage"));
  const seer = fighter({}, { senseMods: [{ kind: "sense", sense: "darkvision", range: 60 }] });
  resolve([mover(1, { col: 0, row: 0 }, [attack(2)], { attackRange: 10 }), mover(2, { col: 5, row: 0 })], { 1: seer, 2: fighter() }, { lit: () => false });
  assert.ok(!seer.attacks[0].more.includes("disadvantage"));
});

test("concentration: a second concentration effect ends the first", () => {
  const bless = anEffect(10, "Blessed", [{ kind: "boost", target: "attack", value: "+1" }], { ...forRounds(10), concentration: true });
  const hex = anEffect(11, "Hexed", [{ kind: "boost", target: "attack", value: "-1" }], { ...forRounds(10), concentration: true });
  const hexUse = gear({ name: "Hex", damage: null, range: 6, statuses: { minutes: 1, target: { source: "Hex", boosts: [], grants: [], effects: [hex] } } });
  const r = resolve(
    [mover(1, { col: 0, row: 0 }, [attack(3, { use: hexUse })]), mover(2, { col: 1, row: 0 }), mover(3, { col: 2, row: 0 })],
    { 1: fighter(), 2: fighter(), 3: fighter() },
    { effectInstances: { 2: [on(bless, 10, 1)] } },
  );
  assert.deepEqual(r.effectInstances.get(2), []);
  assert.match(r.text, /T1 turns their concentration to Hexed: Blessed ends/);
});

test("concentration: a caster hurt makes a Fortitude save, and loses it on a failure", () => {
  const bless = anEffect(10, "Blessed", [{ kind: "boost", target: "attack", value: "+1" }], { ...forRounds(10), concentration: true });
  const r = resolve(
    [mover(1, { col: 0, row: 0 }), mover(2, { col: 1, row: 0 }, [attack(1)])],
    { 1: fighter({ save: 5 }), 2: fighter({ dmg: 4 }), 3: fighter() },
    { effectInstances: { 3: [on(bless, 10, 1)] } },
  );
  assert.match(r.text, /T1's concentration breaks \(Fortitude 5 vs DC 10\)/);
  assert.deepEqual(r.effectInstances.get(3), []);
  const kept = resolve(
    [mover(1, { col: 0, row: 0 }), mover(2, { col: 1, row: 0 }, [attack(1)])],
    { 1: fighter({ save: 12 }), 2: fighter({ dmg: 4 }), 3: fighter() },
    { effectInstances: { 3: [on(bless, 10, 1)] } },
  );
  assert.match(kept.text, /T1 keeps concentrating/);
});

test("shake off: spending the action rolls the save against effects that allow it", () => {
  const grappled = anEffect(12, "Grappled", [{ kind: "forbid", what: "movement" }], { ...forRounds(5), saveAttr: "might", saveDc: 12, saveAction: true });
  const r = resolve([mover(1, { col: 0, row: 0 }, [act("shake")])], { 1: fighter({ save: 14 }) }, { effectInstances: { 1: [on(grappled)] } });
  assert.deepEqual(r.effectInstances.get(1), []);
  const none = resolve([mover(1, { col: 0, row: 0 }, [act("shake")])], { 1: fighter() });
  assert.match(none.text, /nothing to shake off/);
});

test("extra damage on hits from an effect is added and labelled", () => {
  const flaming = anEffect(13, "Flaming weapon", [{ kind: "extra", value: "3", damageType: "fire", when: "dealing" }], { ...forRounds(10) });
  const r = resolve([mover(1, { col: 0, row: 0 }, [attack(2)]), mover(2, { col: 1, row: 0 })], { 1: fighter({ dmg: 2 }, { extras: { dealing: [{ value: "3", damage_type: "fire", name: "Flaming weapon" }], taking: [] } }), 2: fighter() }, { effectInstances: { 1: [on(flaming)] } });
  assert.equal(r.hp.get(2), 15);
  assert.match(r.text, /\+3 fire \(Flaming weapon\)/);
});

test("temporary health and strain from an effect come back with the round", () => {
  const shielding = anEffect(14, "Bolstered", [{ kind: "temphp", value: "6" }, { kind: "strain", attribute: "might", points: 1 }], { ...forRounds(1) });
  const use = gear({ name: "Bolster", damage: null, self: true, statuses: { minutes: 0.1, self: { source: "Bolster", boosts: [], grants: [], effects: [shielding] } } });
  const r = resolve([mover(1, { col: 0, row: 0 }, [act("use", { use })])], { 1: fighter() });
  assert.equal(r.temps.get(1), 6);
  assert.deepEqual(r.strains, [{ tokenId: 1, attribute: "might", points: 1 }]);
});

test("an aura gives its effect to those within it, but not through a wall", async () => {
  const { wall } = await import("./harness");
  const stench = anEffect(70, "Sickened", [{ kind: "roll", roll: "attack", mode: "disadvantage" }]);
  const ghoul = fighter({ side: "hostile" }, { auras: [{ kind: "aura", effect: 70, radius: 10, who: "enemy", self: false, whenEnds: "ends", given: stench }] });
  const run = (walls: ReturnType<typeof wall>[] = []) => resolve([mover(1, { col: 0, row: 0 }), mover(2, { col: 2, row: 0 })], { 1: ghoul, 2: fighter({ side: "party" }) }, { walls });
  assert.deepEqual(run().effectInstances.get(2)?.map((a) => a.effect.name), ["Sickened"]);
  assert.deepEqual(run([wall(1, -3, 1, 3)]).effectInstances.get(2)?.map((a) => a.effect.name) ?? [], [], "a wall between them");
});

test("leaving an aura whose rule says 'runs': its effect stays, counting down its own rounds; 'ends': it comes off (E6-5c)", () => {
  const stench = anEffect(72, "Sickened", [{ kind: "roll", roll: "attack", mode: "disadvantage" }]); // 3 rounds
  const run = (whenEnds: "ends" | "runs") => resolve(
    [mover(1, { col: 0, row: 0 }), mover(2, { col: 1, row: 0 }, [move(2, 0, 5), move(3, 0, 5), move(4, 0, 5), move(5, 0, 5)])],
    { 1: fighter({ side: "hostile" }, { auras: [{ kind: "aura", effect: 72, radius: 10, who: "enemy", self: false, whenEnds, given: stench }] }), 2: fighter({ side: "party" }) },
  );
  assert.deepEqual(run("runs").effectInstances.get(2)?.map((a) => [a.effect.name, a.aura, a.roundsLeft]), [["Sickened", undefined, 2]], "kept, a round off at the round's end");
  assert.ok(run("runs").log.some((l) => /T2 is out of T1's aura: still sickened \(3 rounds\)\./.test(l)), "said in the round log (E6-6)");
  assert.deepEqual(run("ends").effectInstances.get(2)?.map((a) => a.effect.name) ?? [], []);
});

test("an aura's effect remembers what its rule does as they leave (E6-5b)", () => {
  const stench = anEffect(71, "Sickened", [{ kind: "roll", roll: "attack", mode: "disadvantage" }]);
  const ghoul = fighter({ side: "hostile" }, { auras: [{ kind: "aura", effect: 71, radius: 10, who: "enemy", self: false, whenEnds: "runs", given: stench }] });
  const r = resolve([mover(1, { col: 0, row: 0 }), mover(2, { col: 2, row: 0 })], { 1: ghoul, 2: fighter({ side: "party" }) });
  assert.deepEqual(r.effectInstances.get(2)?.map((a) => [a.aura, a.whenEnds]), [[1, "runs"]]);
});
