import { forRounds } from "@tew/engine/effects";
import { test } from "node:test";
import assert from "node:assert/strict";
import { act, attack, anEffect, fighter, gear, mover, resolve, wall } from "./harness";
import { withSeed } from "@/lib/dice";
import { placeArea, type LastingArea } from "@/lib/aoe";
import { SaveNeeded } from "@/lib/resolveRound";

const fireball = (extra = {}) => gear({ name: "Fireball", range: 20, damage: "8", damageType: "fire", area: { shape: "circle", ft: 10, dc: 13, save: "agility", half: true }, ...extra });
const aimAt = (col: number, row: number) => ({ col: col + 0.5, row: row + 0.5 });

test("an area attack: everyone caught saves, success halves, the attacker and those outside are spared", () => {
  const r = resolve(
    [mover(1, { col: 0, row: 0 }, [act("attack", { use: fireball(), aim: aimAt(5, 5) })]), mover(2, { col: 5, row: 5 }), mover(3, { col: 6, row: 5 }), mover(4, { col: 9, row: 5 })],
    { 1: fighter({ dmg: 8 }), 2: fighter({ save: 15 }), 3: fighter({ save: 5 }), 4: fighter({ save: 5 }) },
  );
  assert.equal(r.hp.get(1), 20);
  assert.equal(r.hp.get(2), 16, "saved: half");
  assert.equal(r.hp.get(3), 12, "failed: full");
  assert.equal(r.hp.get(4), 20, "outside");
  const fx = r.frames[1].fx!.find((f) => f.look === "area")!;
  assert.deepEqual("hits" in fx ? fx.hits.map((h) => [h.id, h.outcome]) : [], [[2, "half"], [3, "hit"]]);
});

test("a save that negates leaves nothing; a wall shelters whoever is behind it", () => {
  const spec = fireball({ area: { shape: "circle", ft: 10, dc: 13, save: "agility", half: false } });
  const r = resolve(
    [mover(1, { col: 0, row: 0 }, [act("attack", { use: spec, aim: aimAt(5, 5) })]), mover(2, { col: 5, row: 5 }), mover(3, { col: 5, row: 7 })],
    { 1: fighter({ dmg: 8 }), 2: fighter({ save: 15 }), 3: fighter({ save: 5 }) },
    { walls: [wall(3, 7, 8, 7)] },
  );
  assert.equal(r.hp.get(2), 20);
  assert.equal(r.hp.get(3), 20);
});

test("an area for enemies only spares friends; 'up to N' takes the nearest to the aim", () => {
  const selective = fireball({ targeting: { who: "enemy", count: "all", n: 0 } });
  const r = resolve(
    [mover(1, { col: 0, row: 0 }, [act("attack", { use: selective, aim: aimAt(5, 5) })]), mover(2, { col: 5, row: 5 }), mover(3, { col: 6, row: 5 })],
    { 1: fighter({ dmg: 8, side: "party" }), 2: fighter({ save: 5 }), 3: fighter({ save: 5, side: "party" }) },
  );
  assert.equal(r.hp.get(2), 12);
  assert.equal(r.hp.get(3), 20);

  const two = fireball({ targeting: { who: "", count: "upto", n: 1 } });
  const r2 = resolve(
    [mover(1, { col: 0, row: 0 }, [act("attack", { use: two, aim: aimAt(5, 5) })]), mover(2, { col: 6, row: 6 }), mover(3, { col: 5, row: 5 })],
    { 1: fighter({ dmg: 8 }), 2: fighter({ save: 5 }), 3: fighter({ save: 5 }) },
  );
  assert.equal(r2.hp.get(3), 12, "nearest the aim");
  assert.equal(r2.hp.get(2), 20);
});

test("cones go from the actor towards the aim", () => {
  const breath = gear({ name: "Breath", damage: "6", area: { shape: "cone", ft: 15, dc: 12, save: "agility", half: true } });
  const r = resolve(
    [mover(1, { col: 0, row: 0 }, [act("attack", { use: breath, aim: aimAt(5, 0) })]), mover(2, { col: 2, row: 0 }), mover(3, { col: 0, row: 3 })],
    { 1: fighter({ dmg: 6 }), 2: fighter({ save: 1 }), 3: fighter({ save: 1 }) },
  );
  assert.equal(r.hp.get(2), 14);
  assert.equal(r.hp.get(3), 20);
});

test("an area that stays on the map is handed back as a lasting area", () => {
  const cloud = fireball({ name: "Stinking cloud", area: { shape: "circle", ft: 10, dc: 13, save: "fortitude", half: true, minutes: 1, look: "fog" } });
  const r = resolve([mover(1, { col: 0, row: 0 }, [act("attack", { use: cloud, aim: aimAt(5, 5) })])], { 1: fighter() });
  assert.equal(r.created.length, 1);
  assert.equal(r.created[0].name, "Stinking cloud");
  assert.equal(r.created[0].minutes, 1);
  assert.equal(r.created[0].by, 1);
  assert.equal(r.created[0].sec, 2, "when it appeared (the action takes 2 s), so the replay shows it from then");
  assert.match(r.text, /Stinking cloud stays for 1 min/);
});

const lastingAt = (col: number, row: number, extra: Partial<LastingArea> = {}): LastingArea => ({ effectsWhenEnds: "ends",
  id: 1, name: "Fire wall", look: "fire", area: placeArea("circle", 5, { x: 0, y: 0 }, { x: col + 0.5, y: row + 0.5 }), damage: "4", dc: 12, save: "agility", half: true, ends: 99, ...extra,
});

test("lasting areas catch whoever is in them at the end of the round", () => {
  const r = resolve([mover(2, { col: 5, row: 5 }), mover(3, { col: 9, row: 9 })], { 2: fighter({ save: 5 }), 3: fighter({ save: 5 }) }, { lasting: [lastingAt(5, 5)] });
  assert.equal(r.hp.get(2), 16);
  assert.equal(r.hp.get(3), 20);
  assert.match(r.at(6), /Fire wall lingers: 4 damage/);
});

test("'as they come into it' areas catch someone walking in, once a round", () => {
  const r = resolve(
    [mover(2, { col: 3, row: 5 }, [{ kind: "move", to: { col: 4, row: 5 }, feet: 5 }])],
    { 2: fighter({ save: 5 }) },
    { lasting: [lastingAt(5, 5, { fires: ["enter"] })] },
  );
  assert.equal(r.hp.get(2), 16);
  assert.match(r.text, /catches T2 coming into it/);
});

test("a lasting area's effects land on those who fail its save", () => {
  const burning = anEffect(9, "Burning", [{ kind: "periodic", value: "1", heal: false, damageType: "fire" }], { ...forRounds(2) });
  const r = resolve([mover(2, { col: 5, row: 5 })], { 2: fighter({ save: 5 }) }, { lasting: [lastingAt(5, 5, { effects: [burning] })] });
  assert.ok(r.effectInstances.get(2)?.some((a) => a.effect.name === "Burning"));
});

test("a player's character rolls their own hazard save: the round waits for it, then uses it", () => {
  const movers = () => [mover(1, { col: 0, row: 0 }, [act("attack", { use: fireball(), aim: aimAt(5, 5) })]), mover(2, { col: 5, row: 5 })];
  const fighters = () => ({ 1: fighter({ dmg: 8 }), 2: fighter({ save: 1 }) });
  let key = "";
  assert.throws(() => resolve(movers(), fighters(), { rollers: [2] }), (e: unknown) => {
    assert.ok(e instanceof SaveNeeded);
    assert.equal(e.save.tokenId, 2);
    assert.equal(e.save.attr, "agility");
    assert.equal(e.save.dc, 13);
    key = e.save.key;
    return true;
  });
  const r = resolve(movers(), fighters(), { rollers: [2], decisions: { [key]: 17 } });
  assert.equal(r.hp.get(2), 16, "their 17 saved: half");
});

test("'stays in it' areas: their effects last only while inside (off as they leave); 'leaves it' areas catch whoever leaves", () => {
  const slippery = anEffect(11, "Slippery", [{ kind: "speed", factor: 0.5 }], { ...forRounds(5) });
  const through = [mover(2, { col: 2, row: 5 }, [{ kind: "move", to: { col: 5, row: 5 }, feet: 15 }, { kind: "move", to: { col: 9, row: 5 }, feet: 20 }])];
  const slick = lastingAt(5, 5, { name: "Oil slick", damage: null, fires: ["inside"], effects: [slippery] });
  const r = resolve(through, { 2: fighter({ save: 5 }) }, { lasting: [slick] });
  assert.match(r.text, /T2 is affected by Slippery/);
  assert.match(r.text, /T2 is out of Oil slick: no longer slippery/);
  assert.ok(!r.effectInstances.get(2)?.some((a) => a.effect.name === "Slippery"), "off once out");
  const stay = resolve([mover(2, { col: 5, row: 5 })], { 2: fighter({ save: 5 }) }, { lasting: [slick] });
  assert.ok(stay.effectInstances.get(2)?.some((a) => a.effect.name === "Slippery" && a.area === 1), "still in it: still slippery, while inside");
  const out = resolve(through, { 2: fighter({ save: 5 }) }, { lasting: [lastingAt(5, 5, { name: "Thorns", fires: ["leave"] })] });
  assert.equal(out.hp.get(2), 16);
  assert.match(out.text, /Thorns catches T2 leaving it/);
});

test("a lingering area: staying in it builds the harm (+1 a round); after leaving it still lands, less each round (−2), until gone", () => {
  const fire = lastingAt(5, 5, { name: "Burning room", damage: "4", dc: 40, fires: ["inside"], lingers: true, damageType: "fire" });
  const r1 = resolve([mover(2, { col: 5, row: 5 })], { 2: fighter({ save: 5 }) }, { lasting: [fire] });
  assert.equal(r1.hp.get(2), 16, "first round in it: its damage");
  assert.deepEqual(r1.exposure.get(2)?.map((e) => [e.kind, e.extra, e.last]), [["fire", 1, 4]]);
  const r2 = resolve([mover(2, { col: 5, row: 5 })], { 2: fighter({ hp: 16, save: 5 }) }, { lasting: [fire], exposure: r1.exposure });
  assert.equal(r2.hp.get(2), 11, "second round: 4 + 1");
  const away = resolve([mover(2, { col: 9, row: 9 })], { 2: fighter({ hp: 11, save: 5 }) }, { lasting: [fire], exposure: r2.exposure });
  assert.equal(away.hp.get(2), 8, "out of it: last 5 less 2");
  assert.match(away.text, /Burning room still hurts T2: 3/);
  const later = resolve([mover(2, { col: 9, row: 9 })], { 2: fighter({ hp: 8, save: 5 }) }, { lasting: [fire], exposure: away.exposure });
  assert.equal(later.hp.get(2), 7, "then 1, and it fades");
  assert.equal(later.exposure.get(2)?.length ?? 0, 0);
});

test("fire reaching a flammable area sets it alight: a fire area attack landing on it, or a fire area touching it", () => {
  const oil = lastingAt(5, 5, { id: 7, name: "Oil slick", damage: null, flammable: true });
  const r = resolve([mover(1, { col: 0, row: 0 }, [act("attack", { use: fireball(), aim: aimAt(5, 5) })]), mover(2, { col: 9, row: 9 })], { 1: fighter(), 2: fighter() }, { lasting: [oil] });
  assert.deepEqual(r.ignited, [7]);
  assert.match(r.text, /Oil slick catches fire!/);
  const wall = lastingAt(6, 5, { id: 8, name: "Fire wall", look: "fire", damageType: "fire" });
  const r2 = resolve([mover(2, { col: 9, row: 9 })], { 2: fighter() }, { lasting: [oil, wall] });
  assert.deepEqual(r2.ignited, [7]);
  const cold = resolve([mover(1, { col: 0, row: 0 }, [act("attack", { use: fireball({ damageType: "cold" }), aim: aimAt(5, 5) })])], { 1: fighter() }, { lasting: [oil] });
  assert.deepEqual(cold.ignited, [], "cold doesn't light it");
});

test("fire at someone (a lit arrow) lights what they stand in, hit or plain miss; a natural 1 goes astray, lighting one in range half the time", () => {
  const oil = lastingAt(5, 5, { id: 7, name: "Oil slick", damage: null, flammable: true });
  const arrow = gear({ name: "Lit arrow", range: 12, damageType: "fire" });
  const shoot = (o: { hit?: number; nat?: number }, at = 5, use = arrow) =>
    resolve([mover(1, { col: 0, row: 0 }, [attack(2, { use })]), mover(2, { col: at, row: 5 })], { 1: fighter(o), 2: fighter({ def: 12 }) }, { lasting: [oil] });
  const hit = shoot({ hit: 18 });
  assert.deepEqual(hit.ignited, [7]);
  assert.match(hit.text, /Oil slick catches fire!/);
  assert.deepEqual(shoot({ hit: 3 }).ignited, [7], "a plain miss is close enough");
  assert.deepEqual(shoot({ hit: 18 }, 9).ignited, [], "not standing in it");
  assert.deepEqual(shoot({ hit: 18 }, 5, gear({ name: "Arrow", range: 12 })).ignited, [], "no fire");
  const wild = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((seed) => withSeed(seed, () => shoot({ nat: 1, hit: 1 }, 9).ignited.length));
  assert.ok(wild.includes(0) && wild.includes(1), `a natural 1: sometimes, wherever it was aimed (${wild})`);
  assert.match(withSeed(wild.indexOf(1) + 1, () => shoot({ nat: 1, hit: 1 }, 9)).text, /Oil slick catches fire from a stray Lit arrow!/);
});

test("aimed at a spot, not someone: no one is hit, fire there lights what's flammable; a natural 1 goes astray", () => {
  const oil = lastingAt(5, 5, { id: 7, name: "Oil slick", damage: null, flammable: true });
  const torch = gear({ name: "Thrown torch", range: 8, damageType: "fire" });
  const toss = (o: { nat?: number }, aim = aimAt(5, 5), use = torch) =>
    resolve([mover(1, { col: 0, row: 0 }, [act("attack", { use, aim })]), mover(2, { col: 5, row: 5 })], { 1: fighter(o), 2: fighter({ hp: 10 }) }, { lasting: [oil] });
  const r = toss({});
  assert.deepEqual(r.ignited, [7]);
  assert.equal(r.hp.get(2), 10, "no one is hit, even standing there");
  assert.match(r.text, /aims Thrown torch at 5, 5\./);
  assert.match(r.text, /Oil slick catches fire!/);
  assert.ok(r.frames.some((f) => f.fx?.some((x) => x.look === "arrow" && "spot" in x && !!x.spot)), "it flies to the spot");
  assert.deepEqual(toss({}, aimAt(2, 2)).ignited, [], "somewhere else");
  assert.deepEqual(toss({}, aimAt(5, 5), gear({ name: "Arrow", range: 12 })).ignited, [], "no fire");
  assert.match(toss({}, aimAt(9, 9)).text, /out of reach/);
  const wild = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((seed) => withSeed(seed, () => toss({ nat: 1 }).ignited.length));
  assert.ok(wild.includes(0) && wild.includes(1), `a natural 1: only sometimes, even aimed right at it (${wild})`);
});

test("cold landing on deep water freezes it; fire landing on ice thaws it (an area, or a bolt at someone standing in it)", () => {
  const pond = lastingAt(5, 5, { id: 9, name: "Pond", damage: null, traits: ["deep"] } as never);
  const cold = resolve([mover(1, { col: 0, row: 0 }, [act("attack", { use: fireball({ name: "Cone of cold", damageType: "cold" }), aim: aimAt(5, 5) })])], { 1: fighter() }, { lasting: [pond] });
  assert.deepEqual(cold.water, [{ id: 9, from: "deep", to: "frozen" }]);
  assert.match(cold.text, /Pond freezes over!/);
  const ice = lastingAt(5, 5, { id: 9, name: "Pond", damage: null, traits: ["frozen"] } as never);
  const bolt = resolve([mover(1, { col: 0, row: 0 }, [attack(2, { use: gear({ name: "Fire bolt", range: 12, damageType: "fire" }) })]), mover(2, { col: 5, row: 5 })], { 1: fighter({ hit: 3 }), 2: fighter() }, { lasting: [ice] });
  assert.deepEqual(bolt.water, [{ id: 9, from: "frozen", to: "deep" }], "a plain miss is close enough");
  assert.match(bolt.text, /Pond thaws!/);
  assert.deepEqual(resolve([mover(1, { col: 0, row: 0 }, [act("attack", { use: fireball(), aim: aimAt(5, 5) })])], { 1: fighter() }, { lasting: [pond] }).water, [], "fire on water: nothing");
});

test("an area with no damage of its own (a smoke bomb) hurts no one: not the user's weapon damage", () => {
  const blinded = anEffect(41, "Blinded", [{ kind: "roll", roll: "attack", mode: "disadvantage" }]);
  const smoke = gear({ name: "Popping Smoke", damage: null, area: { shape: "circle", ft: 15, dc: 99, save: "agility", half: false, at: "self" }, statuses: { minutes: 0.1, target: { source: "Popping Smoke", boosts: [], grants: [], effects: [blinded] } } });
  const r = resolve(
    [mover(1, { col: 5, row: 5 }, [act("attack", { use: smoke, aim: aimAt(5, 5) })]), mover(2, { col: 6, row: 5 })],
    { 1: fighter({ dmg: 7 }), 2: fighter({ hp: 7 }) },
  );
  assert.equal(r.hp.get(2), 7);
  assert.ok(!r.log.some((l) => /damage \(|is down/.test(l)), r.log.join("\n"));
  assert.ok(r.log.some((l) => /is caught in Popping Smoke/.test(l)), r.log.join("\n"));
});

test("an area attack's effects hang off its damage save: half lands them without their own save, a save that stops the damage stops them (the poisoned dagger shape)", () => {
  const poisoned = anEffect(8, "Poisoned", [{ kind: "boost", target: "attack", value: "-2" }], { ...forRounds(3), applySaveAttr: "fortitude", applySaveDc: 1 }); // would always resist on its own
  const venom = (half: boolean) => fireball({ area: { shape: "circle", ft: 10, dc: 13, save: "agility", half }, statuses: { minutes: 0.1, target: { source: "Venom", boosts: [], grants: [], effects: [poisoned] } } });
  const run = (half: boolean) => resolve(
    [mover(1, { col: 0, row: 0 }, [act("attack", { use: venom(half), aim: aimAt(5, 5) })]), mover(2, { col: 5, row: 5 }), mover(3, { col: 6, row: 5 })],
    { 1: fighter({ dmg: 8 }), 2: fighter({ save: 15 }), 3: fighter({ save: 5 }) },
  );
  const h = run(true);
  assert.ok(h.effectInstances.get(2)?.some((a) => a.effect.name === "Poisoned"), "saved for half: the poison still landed");
  assert.ok(h.effectInstances.get(3)?.some((a) => a.effect.name === "Poisoned"), "failed: landed");
  const n = run(false);
  assert.equal(n.hp.get(2), 20);
  assert.ok(!n.effectInstances.get(2)?.some((a) => a.effect.name === "Poisoned"), "the save stopped the damage: no poison");
  assert.ok(n.effectInstances.get(3)?.some((a) => a.effect.name === "Poisoned"));
});
