// Dry run: the bundle's end-of-round effect tick, run by the interpreter, against today's tickEffectInstances.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rulesOf } from "../src/rules.ts";
import { tickEffectInstances } from "../src/resolveRound.ts";
import { resistsOf, type Effect, type EffectInstance, type Modifier } from "../src/effects.ts";
import type { Status } from "../src/status.ts";
import type { Actor } from "../src/actor.ts";
import { withSeed } from "../src/dice.ts";
import { loadSystem, type Bundle } from "../src/system/interpreter.ts";
import { enginePlatform, fold, world, type BundleCreature } from "../src/system/engineAdapter.ts";

const bundle = JSON.parse(readFileSync(new URL("../src/system/turn-of-the-century-v1.json", import.meta.url), "utf8")) as Bundle;
const sys = loadSystem(bundle, enginePlatform, { fold });

const E = (id: number, name: string, e: Partial<Effect>): Effect => ({ id, name, description: "", modifiers: [], duration: { n: 3, unit: "rounds" }, ...e } as Effect);
const EFFECTS: { effect: Effect; rounds: number | null; aura?: number }[] = [
  { effect: E(1, "Poison", { modifiers: [{ kind: "periodic", value: "1d4", heal: false, damageType: "poison", saveAttr: "fortitude", saveDc: 12 }], saveWhen: "end", saveAttr: "fortitude", saveDc: 13 } as never), rounds: 3 },
  { effect: E(2, "Regeneration", { modifiers: [{ kind: "periodic", value: "1d6", heal: true, damageType: "" }] } as never), rounds: null },
  { effect: E(3, "Burning", { modifiers: [{ kind: "periodic", value: "2d6", heal: false, damageType: "fire" }] } as never), rounds: 2 },
  { effect: E(4, "Asleep", { endsOnDamage: true } as never), rounds: 4 },
  { effect: E(5, "Held", { saveWhen: "damaged", saveAttr: "might", saveDc: 12 } as never), rounds: 5 },
  { effect: E(6, "Rot aura", { modifiers: [{ kind: "periodic", value: "1d4", heal: false, damageType: "necrotic" }] } as never), rounds: null, aura: 7 },
  { effect: E(7, "Curse", { saveWhen: "end", saveAttr: "agility", saveDc: 15 } as never), rounds: null },
  { effect: E(8, "Acid", { modifiers: [{ kind: "periodic", value: "1d8", heal: false, damageType: "acid", saveAttr: "agility", saveDc: 14, savePct: 25 }] } as never), rounds: 1 },
];
const S = (source: string, s: Partial<Status>): Status => ({ source, boosts: [], grants: [], ...s });
const STATUSES: Status[] = [
  S("Bless", { boosts: [{ target: "save", value: "1d4" }] as never }),
  S("Sickened", { grants: [{ roll: "save:fortitude", mode: "disadvantage" }] as never }),
  S("Nimble", { grants: [{ roll: "save:agility", mode: "advantage" }] as never }),
  S("Tough", { boosts: [{ target: "attribute:fortitude", value: "+2" }] as never }),
];
const RESISTS: Modifier[][] = [[], [{ kind: "resist", damageType: "fire", level: "resistant" }], [{ kind: "resist", damageType: "poison", level: "immune" }], [{ kind: "resist", damageType: "acid", level: "vulnerable" }]];

test("bundle: 5,000 seeded end-of-round ticks leave the same health, effects, rounds left and concentration as today's engine", () => {
  let pick = 0; const r = (n: number) => { pick = (pick * 1103515245 + 12345) % 2 ** 31; return (pick >>> 8) % n; };
  let ended = 0, downs = 0, saves = 0, broken = 0;
  for (let seed = 1; seed <= 5000; seed++) {
    const who = Array.from({ length: 1 + r(3) }, (_, i) => {
      const attributes = { might: 3 + r(16), agility: 3 + r(16), fortitude: 3 + r(16) };
      const effects: EffectInstance[] = EFFECTS.filter(() => r(3) === 0).map((x) => ({ effect: x.effect, roundsLeft: x.rounds === null ? null : 1 + r(x.rounds + 1), by: null, ...(x.aura ? { aura: x.aura } : {}) }));
      return { id: i + 1, concentrating: r(2) === 0, attributes, statuses: STATUSES.filter(() => r(3) === 0), resist: RESISTS[r(RESISTS.length)], effects, hp: 1 + r(30) };
    });
    // Today.
    const want = withSeed(seed, () => {
      const hp = new Map(who.map((c) => [c.id, c.hp])), down = new Set<number>(), log: string[] = [];
      const fighters = new Map<number, Actor>(who.map((c) => [c.id, { ...rulesOf({ attributes: c.attributes as never, equipment: {} as never }, c.hp, c.statuses, () => undefined), maxHp: 30, resist: resistsOf(c.resist) }]));
      const effectsOn = new Map(who.map((c) => [c.id, c.effects.map((a) => ({ ...a }))]));
      tickEffectInstances(effectsOn, { hp, fighters, down, nameOf: (id) => `#${id}`, log, sec: 6, hurt: () => 0 });
      // Then concentration, for the health each lost over the tick: resolveRound.ts:1481 and its concentrationCheck
      // (382-390), copied here because it's a closure inside resolveMovement, not exported.
      const broke = new Set<number>();
      for (const c of who) {
        const h = hp.get(c.id)!;
        if (!c.concentrating || !(h < c.hp)) continue;
        if (h <= 0) { broke.add(c.id); continue; }
        const dc = Math.max(10, Math.floor((c.hp - h) / 2)), s = fighters.get(c.id)!.save!("fortitude");
        if (s.total < dc) broke.add(c.id);
      }
      return { log, after: who.map((c) => ({ hp: hp.get(c.id), effects: effectsOn.get(c.id)!.map((a) => `${a.effect.name}:${a.roundsLeft}`), broke: broke.has(c.id) })) };
    });
    // The bundle.
    const got = withSeed(seed, () => {
      world.creatures = who.map((c): BundleCreature => ({ name: `#${c.id}`, attributes: c.attributes, statuses: c.statuses, mods: c.resist, items: [], health: { max: 30, current: c.hp, temporary: 0 }, effects: c.effects.map((a) => ({ ...a })), concentratingOn: c.concentrating ? ["Bless"] : [] }));
      const run = sys.handle({ type: "TimeReached", mark: "roundEnd" });
      saves += run.events.filter((e) => e.type === "SaveRolled").length;
      const broke = new Set(run.events.filter((e) => e.type === "ConcentrationBroken").map((e) => e.caster));
      return world.creatures.map((c) => ({ hp: c.health.current, effects: (c.effects ?? []).map((a) => `${a.effect.name}:${a.roundsLeft}`), broke: broke.has(c) }));
    });
    assert.deepEqual(got, want.after, `seed ${seed}: ${JSON.stringify(who.map((c) => ({ ...c, effects: c.effects.map((a) => `${a.effect.name}:${a.roundsLeft}`), statuses: c.statuses.map((s) => s.source) })))}\n${want.log.join("\n")}`);
    ended += who.reduce((n, c, i) => n + c.effects.length - want.after[i].effects.length, 0);
    downs += want.after.filter((x, i) => x.hp === 0 && who[i].hp > 0).length;
    broken += want.after.filter((x) => x.broke).length;
  }
  console.log(`# mix: ${saves} saves, ${ended} effects ended, ${downs} creatures went down, ${broken} lost concentration`);
  assert.ok(saves > 1000 && ended > 1000 && downs > 50);
});

test("bundle: an effect's damage takes temporary health first (a change from today's engine)", () => {
  const poison = { effect: EFFECTS[2].effect, roundsLeft: 2, by: null } as EffectInstance; // Burning: 2d6 fire, no save
  world.creatures = [{ name: "Mags", attributes: {}, statuses: [], items: [], health: { max: 30, current: 10, temporary: 4 }, effects: [poison] }];
  withSeed(1, () => sys.handle({ type: "TimeReached", mark: "roundEnd" }));
  const lost = 14 - (world.creatures[0].health.current + world.creatures[0].health.temporary);
  assert.equal(world.creatures[0].health.temporary, Math.max(0, 4 - lost), "temporary goes first");
  assert.equal(world.creatures[0].health.current, 10 - Math.max(0, lost - 4));
});
