// Dry run: the Turn of the Century bundle's attack chain, run by the interpreter, against today's engine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rulesOf } from "../src/rules.ts";
import { changeHealth } from "../src/health.ts";
import { afterResist, combineResist, resistsOf, type Modifier } from "../src/effects.ts";
import { critImmune, type Status } from "../src/status.ts";
import { usingDice, withSeed } from "../src/dice.ts";
import { loadSystem, type Bundle } from "../src/system/interpreter.ts";
import { enginePlatform, type BundleCreature } from "../src/system/engineAdapter.ts";
import type { Item } from "../src/catalog.ts";

const bundle = JSON.parse(readFileSync(new URL("../src/system/turn-of-the-century-v1.json", import.meta.url), "utf8")) as Bundle;
const sys = loadSystem(bundle, enginePlatform);
const creature = (c: Partial<BundleCreature> & { name: string }): BundleCreature => ({ attributes: {}, statuses: [], items: [], health: { max: 20, current: 20, temporary: 0 }, ...c });

test("bundle: rules.test's actor, through the bundle's formulas: defense 18, damage 5", () => {
  const plate = { id: 1, name: "Plate", defense: "6" } as never as Item, club = { id: 2, name: "Club", damage: "4", attack: "" } as never as Item;
  const a = creature({ name: "A", attributes: { agility: 14, might: 12 }, items: [plate, club], weapon: club });
  assert.equal(sys.formula("defense")(a), 18, "10 + 2 agility + 6 armour");
  assert.equal(sys.formula("damage")(a, a.weapon, false), 5, "club 4 + 1 might");
});

test("bundle: health.test's damage cases, through damage.apply and health.down", () => {
  for (const amount of [2, 5, 20]) {
    const t = creature({ name: "Mags", health: { max: 7, current: 5, temporary: 3 } });
    const run = sys.handle({ type: "DamageDealt", target: t, amount });
    const h = run.events.find((e) => e.type === "HealthChanged")!;
    assert.deepEqual({ current: h.current, temporary: h.temporary }, changeHealth({ dice: "2d6", rolls: [], plus: 0, ...t.health }, "damage", amount));
    assert.equal(run.events.some((e) => e.type === "Downed"), h.current === 0);
  }
});

test("bundle: the bundle's own attack specs", () => {
  const cane = { id: 3, name: "Cane", damage: "1d6", attack: "" } as never as Item;
  const ada = creature({ name: "Ada", attributes: { might: 14 }, items: [cane], weapon: cane });
  const wall = (d: number) => creature({ name: "Thug", statuses: [{ source: "test", boosts: [], grants: [], sets: [{ target: "defense", value: d }] }] });
  const types = (r: { events: { type: string }[] }) => r.events.map((e) => e.type);
  // A natural 20 always hits and doubles the dice (spec 1): dice 3 and 4, + 2 Might = 9.
  let r = usingDice([3, 4], () => sys.handle({ type: "AttackRolled", attacker: ada, target: wall(30), weapon: cane, faces: [20, 1], mode: "normal" }));
  assert.deepEqual(types(r).slice(0, 4), ["AttackRolled", "AttackStands", "AttackHit", "DamageDealt"]);
  assert.equal(r.events[3].amount, 9);
  // A natural 1 always misses (spec 2).
  r = sys.handle({ type: "AttackRolled", attacker: creature({ name: "Ada", attributes: { might: 20 } }), target: wall(2), faces: [1, 20], mode: "normal" });
  assert.equal(r.events[2].type, "AttackMissed"); assert.equal(r.events[2].fumble, true);
  // Advantage keeps the higher face (spec 3).
  r = sys.handle({ type: "AttackRolled", attacker: creature({ name: "Ada" }), target: wall(15), faces: [4, 16], mode: "advantage" });
  assert.equal(r.events[2].type, "AttackHit"); assert.equal(r.events[2].total, 16);
});

// A pool of statuses and modifiers today's rules read, to mix at random.
const S = (source: string, s: Partial<Status>): Status => ({ source, boosts: [], grants: [], ...s });
const ATTACKER_STATUSES: Status[] = [
  S("Bless", { boosts: [{ target: "attack", value: "1d4" }] as never }),
  S("Hampered", { grants: [{ roll: "attack", mode: "disadvantage" }] as never }),
  S("Inspired", { grants: [{ roll: "attack", mode: "advantage" }] as never }),
  S("Improved critical", { tweaks: [{ kind: "crit", range: 19 }] }),
  S("Strength 19", { sets: [{ target: "attribute:might", value: 19 }] as never }),
  S("Enfeebled", { caps: [{ target: "attribute:might", value: 8 }] as never }),
  S("Bulk up", { boosts: [{ target: "attribute:might", value: "+2" }] as never }),
  S("Shrunk", { factors: [{ target: "damage", factor: 0.5 }] as never }),
  S("Enraged", { boosts: [{ target: "damage", value: "1d6" }] as never, factors: [{ target: "damage", factor: 2 }] as never }),
];
const TARGET_STATUSES: Status[] = [
  S("Exposed", { grants: [{ roll: "attacked", mode: "advantage" }] as never }),
  S("Dodging", { grants: [{ roll: "attacked", mode: "disadvantage" }] as never }),
  S("Mage Armor", { sets: [{ target: "defense", value: 13, plus: "agility" }] as never }),
  S("Shield", { boosts: [{ target: "defense", value: "+5" }] as never }),
  S("Adamantine", { tweaks: [{ kind: "nocrit" }] }),
  S("Slowed", { factors: [{ target: "defense", factor: 0.5 }] as never }),
];
const RESISTS: Modifier[][] = [[], [{ kind: "resist", damageType: "bludgeoning", level: "resistant" }], [{ kind: "resist", damageType: "*" as never, level: "vulnerable" }],
  [{ kind: "resist", damageType: "bludgeoning", level: "immune" }], [{ kind: "resist", damageType: "bludgeoning", level: "resistant" }, { kind: "resist", damageType: "*" as never, level: "vulnerable" }]];
const WEAPONS: (Item | undefined)[] = [undefined, { id: 10, name: "Club", damage: "1d6", attack: "+1", damageType: "bludgeoning" } as never, { id: 11, name: "Maul", damage: "2d6", attack: "1d4", damageType: "bludgeoning" } as never];
const ARMOUR: Item[][] = [[], [{ id: 20, name: "Leather", defense: "1" } as never], [{ id: 21, name: "Chain", defense: "1d4" } as never]];

test("bundle: 5,000 seeded attacks give the same totals, hits, crits, damage and health as today's engine", () => {
  let pick = 0; const r = (n: number) => { pick = (pick * 1103515245 + 12345) % 2 ** 31; return (pick >>> 8) % n; };
  const some = <T>(xs: T[]) => xs.filter(() => r(3) === 0);
  let hits = 0, crits = 0;
  for (let seed = 1; seed <= 5000; seed++) {
    const weapon = WEAPONS[r(WEAPONS.length)], attackerItems = weapon ? [weapon] : [];
    const aAttr = { might: 3 + r(16), agility: 3 + r(16) }, tAttr = { might: 3 + r(16), agility: 3 + r(16) };
    const aSt = some(ATTACKER_STATUSES), tSt = some(TARGET_STATUSES), armour = ARMOUR[r(ARMOUR.length)], resist = RESISTS[r(RESISTS.length)];
    const hp = { max: 30, current: 1 + r(30), temporary: r(3) ? 0 : r(8) };
    const damageType = (weapon as { damageType?: string } | undefined)?.damageType ?? null;
    // Today: rulesOf for both, then resolveRound's hit and crit lines (1266, 1392), afterResist and changeHealth.
    const want = withSeed(seed, () => {
      const items = new Map<number, Item>([...attackerItems, ...armour].map((i) => [i.id, i]));
      const A = rulesOf({ attributes: aAttr as never, equipment: (weapon ? { "main hand": weapon.id } : {}) as never }, 20, aSt, (id) => items.get(id));
      const T = rulesOf({ attributes: tAttr as never, equipment: Object.fromEntries(armour.map((i) => ["body", i.id])) as never }, 20, tSt, (id) => items.get(id));
      const a = A.attack(undefined, T), d = T.defense();
      const hit = !a.fumble && (a.crit || a.total >= d.total), crit = !!a.crit && !critImmune(T.statuses);
      if (!hit) return { total: a.total, hit, crit: false, health: hp };
      const dmg = A.damage(undefined, crit).total;
      const level = damageType ? combineResist([...(resistsOf(resist)[damageType] ?? []), ...(resistsOf(resist)["*"] ?? [])]) : combineResist(resistsOf(resist)["*"]);
      const h = changeHealth({ dice: "", rolls: [], plus: 0, ...hp }, "damage", afterResist(dmg, level)) as { current: number; temporary: number };
      return { total: a.total, hit, crit, health: { ...hp, ...h } };
    });
    // The bundle: AttackDeclared, run by the interpreter from the same seed.
    const got = withSeed(seed, () => {
      const attacker = creature({ name: "A", attributes: aAttr, statuses: aSt, items: attackerItems, weapon });
      const target = creature({ name: "T", attributes: tAttr, statuses: tSt, items: armour, mods: resist, health: { ...hp } });
      const run = sys.handle({ type: "AttackDeclared", attacker, target, weapon, mode: "normal" });
      const res = run.events.find((e) => e.type === "AttackHit" || e.type === "AttackMissed")!;
      const hc = run.events.find((e) => e.type === "HealthChanged");
      return { total: res.total, hit: res.type === "AttackHit", crit: res.type === "AttackHit" ? !!res.crit : false, health: hc ? { ...hp, current: hc.current, temporary: hc.temporary } : hp };
    });
    assert.deepEqual(got, want, `seed ${seed}: ${JSON.stringify({ weapon: weapon?.name, aAttr, tAttr, aSt: aSt.map((s) => s.source), tSt: tSt.map((s) => s.source), armour: armour.map((i) => i.name), resist })}`);
    if (want.hit) hits++; if (want.crit) crits++;
  }
  console.log(`# mix: ${hits} hits, ${crits} crits in 5,000`);
  assert.ok(hits > 1000 && crits > 100, `a fair mix: ${hits} hits, ${crits} crits`);
});

test("bundle: which rules an attack runs, in order", () => {
  const club = { id: 10, name: "Club", damage: "1d6", attack: "+1", damageType: "bludgeoning" } as never as Item;
  const run = usingDice([15, 3, 4], () => sys.handle({ type: "AttackDeclared", attacker: creature({ name: "A", items: [club], weapon: club }), target: creature({ name: "T" }), weapon: club, mode: "normal" }));
  assert.deepEqual(run.events.map((e) => e.type), ["AttackDeclared", "AttackRolled", "AttackStands", "AttackHit", "DamageDealt", "HealthChanged"]);
  // The effect.listen rules run too: they find no trigger modifiers here, so they emit nothing. Depth first: each
  // event's own listener runs once everything its earlier rules caused is done, so the AttackDeclared one comes last.
  assert.deepEqual(run.fired.filter((id) => !id.startsWith("effect.listen.")), ["attack.mode", "attack.stands", "attack.resolve", "attack.damage", "damage.apply"]);
  assert.deepEqual(run.fired.filter((id) => id.startsWith("effect.listen.")), ["effect.listen.damaged", "effect.listen.hit", "effect.listen.hitting", "effect.listen.would_hit", "effect.listen.attacked"]);
});
