import type { Duration, Lifecycle as DomainLifecycle, TimeUnit, WhenEnds } from "@tew/domain";
/**
 * Effects and modifiers:
 * - a Modifier is one change while it's active (+2 defense, disadvantage on attacks, 1d2 poison damage a round);
 * - an Effect is what the GM makes: a name, its rules (modifiers) and how long it lasts (rounds, with its saves and
 *   what ends it; while equipped; always). Actions, the GM, items, creatures and professions grant effects.
 * - a Effect is the engine's word for an effect as it was put on a creature (a kept copy, with rounds left); the
 *   engine only ever reads modifiers.
 */
import type { Boost, DamageType, RollGrant, RollKind } from "./actions.ts";
import { DAMAGE_TYPES, rollKindLabel } from "./actions.ts";
import { ATTRIBUTES, type Attribute } from "./attributes.ts";
import { targetLabel, type ModifierTarget } from "./modifiers.ts";
import type { TargetWho } from "./sides.ts";
import type { VfxKind } from "./looks.ts";

/**
 * Changes to how a d20 comes up: reroll a result at or below `at` once and keep the new one; count a result below `min`
 * as `min`; attacks critical on `range`-20; critical hits against them are normal hits.
 */
export type RollTweak = { kind: "reroll"; roll: RollKind; at: number } | { kind: "minroll"; roll: RollKind; min: number } | { kind: "crit"; range: number } | { kind: "nocrit" };

/** One change while it's active. More kinds (set, multiply, resist, forbid…) come with the backlog. */
export type Modifier =
  | { kind: "boost"; target: ModifierTarget; value: string; unit?: string } // add a number or dice (+2, -1d4); unit: a speed change's (unsaid: ft per round)
  | { kind: "roll"; roll: RollKind; mode: "advantage" | "disadvantage" }
  | { kind: "periodic"; value: string; heal: boolean; damageType: DamageType | ""; saveAttr?: Attribute | ""; saveDc?: number; savePct?: number } // at the end of each round (a save leaves savePct % of the damage)
  | { kind: "instant"; value: string; heal: boolean; damageType: DamageType | "" } // once, as the effect lands (a healing draught)
  | { kind: "resist"; damageType: DamageType; level: Resist } // how they take a kind of damage
  | { kind: "extra"; value: string; damageType: DamageType | ""; when: "dealing" | "taking" } // extra dice on a hit: on their hits, or on hits against them (by whoever put it on them)
  | { kind: "forbid"; what: Forbid } // can't do it at all (Incapacitated: no actions, bonus actions or reactions)
  | { kind: "autofail"; save: Attribute } // fails that kind of save without rolling (Stunned: Might and Agility)
  | { kind: "speed"; factor: number } // their speed multiplied (×½ crawling, ×2 hasted), after any boosts; several multiply together
  | { kind: "set"; target: ModifierTarget; value: number; plus?: Attribute; unit?: string } // becomes at least this (Strength 19; defense 13 + Agility); the highest wins
  | { kind: "multiply"; target: ModifierTarget; factor: number } // multiplied after boosts and settings (damage ×2, defense ×½)
  | { kind: "temphp"; value: string } // temporary health as it lands (the highest counts, it doesn't add up)
  | { kind: "maxhp"; value: number } // maximum health raised (or lowered) while it lasts
  | Trigger
  | RollTweak // reroll / minroll / crit / nocrit: what happens to the dice
  | { kind: "strain"; attribute: Attribute; points: number } // strain points on an attribute as it lands (each −1; negative: treatment takes them off); they outlast the effect and drain with rest
  | { kind: "sense"; sense: Sense; range?: number } // what they can see, and whether they can be seen (darkvision: range in ft; blind: how far they still perceive, ft, default 5)
  | { kind: "cap"; target: ModifierTarget | "darkvision"; value: number; unit?: string } // at most this ("reduced to"); the lowest cap wins, over boosts and "becomes"
  | { kind: "aura"; effect: number; radius: number; who: TargetWho; self: boolean; whenEnds: WhenEnds; given?: Effect; look?: VfxKind }; // whenEnds: as they leave it (E6-4) // look: drawn round them on the map (a green haze) // gives an effect to those within `radius` ft (allies, enemies or anyone; maybe itself) while they're there; `given`: that effect, filled in when read

/**
 * Something that fires on an event: when they're hit (the other creature: the attacker) or when they hit someone (the
 * other: whoever they hit), in melee or by any attack. It can damage the other creature (a save may halve or negate it)
 * and put an effect on the other creature or on themselves. Their effect can end as it fires (its lifecycle says).
 */
export type TriggerEvent = "hit" | "hitting" | "moves" | "start" | "damaged" | "attacked" | "would_hit"; // would_hit: an attack roll against them would hit, before it counts (the other: the attacker) // attacked: a creature attacks them, before the roll (the other: the attacker) // damaged: any damage they take (the other: whoever dealt it, if anyone) // moves / start: no one else in it (they take its damage; "the other" is themselves)
export type Trigger = {
  kind: "trigger";
  on: TriggerEvent;
  reach: "melee" | "any";
  damage: string; // dice to the other creature ('' = none)
  damageType: DamageType | "";
  saveAttr: Attribute | ""; // the other creature's save against the damage
  saveDc: number;
  saveHalves: boolean; // a save halves it (else negates it)
  effect: number; // a catalog effect put on someone (0 = none)
  effectOn: "other" | "self";
  given?: Effect; // that effect, filled in when read
  damageTo?: "other" | "self"; // who takes the damage (or the healing): the other creature (default), or whoever has it (backwash)
  heal?: boolean; // heals instead of damaging
  amountMod?: { whose: "self" | "other"; attr: Attribute }; // adds an attribute's modifier (whoever has it, or the other creature) to the amount
  from?: "anyone" | "source"; // only when the other creature is the one that applied the effect
  savePct?: number; // what a successful save leaves of the damage, % (else saveHalves: 50 or 0)
  reroll?: boolean; // the other creature rerolls the attack and uses the lower result (would_hit)
  reaction?: boolean; // uses their reaction: fires only if it's unspent this round (and reactions aren't stopped), then it's spent
};
/** What a successful save leaves of some damage, %: set, or half / none. */
export const savePct = (m: { savePct?: number; saveHalves?: boolean }) => m.savePct ?? (m.saveHalves === false ? 0 : 50);
export const TRIGGER_EVENTS: [TriggerEvent, string][] = [["hit", "when they're hit"], ["hitting", "when they hit someone"], ["moves", "when they move (first time each round)"], ["start", "at the start of each round"]];

/** Senses: blind (sees only within 5 ft), invisible (unseen by those who can't see invisible), sees invisible. */
export type Sense = "blind" | "invisible" | "seeinvisible" | "darkvision";
export const SENSES: [Sense, string][] = [["blind", "blind (sees only within 5 ft)"], ["invisible", "invisible"], ["seeinvisible", "sees invisible things"]];
export type Senses = { blind: boolean; invisible: boolean; seeInvisible: boolean; darkvision: number; blindRange: number }; // darkvision: ft (0 = none); blindRange: how far a blind creature perceives (grid units)
/** Senses from a set of modifiers. */
export function sensesFrom(mods: Modifier[]): Senses {
  const has = (s: Sense) => mods.some((m) => m.kind === "sense" && m.sense === s);
  // Darkvision: the best one counts, then any cap ("reduced to") holds it down. Blindness: the shortest range counts.
  const best = mods.reduce((r, m) => (m.kind === "sense" && m.sense === "darkvision" ? Math.max(r, m.range ?? 60) : r), 0);
  const cap = mods.reduce((r, m) => (m.kind === "cap" && m.target === "darkvision" ? Math.min(r, m.value) : r), Infinity);
  const blindFt = mods.reduce((r, m) => (m.kind === "sense" && m.sense === "blind" ? Math.min(r, m.range ?? 5) : r), Infinity);
  return { blind: has("blind"), invisible: has("invisible"), seeInvisible: has("seeinvisible"), darkvision: Math.min(best, cap), blindRange: blindRangeOf(blindFt) };
}
/** How far a blind creature perceives (grid units: the squares around them, diagonals too). */
export const BLIND_RANGE = 1.5;
/** A blind creature's reach in grid units, for so many feet (5 ft: the squares around them). */
export const blindRangeOf = (ft: number) => (Number.isFinite(ft) ? ft / 5 + 0.5 : BLIND_RANGE);
/** Whether someone with these senses can see someone with those (range aside: blindness limits how far). */
export const seesThem = (viewer: Senses, target: Senses) => !target.invisible || viewer.seeInvisible;
/** Advantage / disadvantage from not being seen: attacking someone you can't see (disadvantage), attacking unseen (advantage). */
export function unseenModes(attacker: Senses, target: Senses): ("advantage" | "disadvantage")[] {
  return [...(!seesThem(attacker, target) ? (["disadvantage"] as const) : []), ...(!seesThem(target, attacker) ? (["advantage"] as const) : [])];
}

/** What a modifier can forbid: a kind of step, moving, or attacking whoever put the effect on them (Hypnotized). */
export type Forbid = "actions" | "bonus" | "reactions" | "movement" | "attack-source";
export const FORBIDS: [Forbid, string][] = [["actions", "actions"], ["bonus", "bonus actions"], ["reactions", "reactions"], ["movement", "moving"], ["attack-source", "attacking whoever caused it"]];

/** What a creature can't do now, and why (the effect's name), plus saves it fails and who it can't attack. */
export interface Restrictions {
  forbid: Partial<Record<"action" | "bonus" | "reaction" | "movement", string>>; // by step kind (as stepKind names them)
  autofail: Attribute[];
  spare: number[]; // who it can't attack (whoever hypnotized it)
}
export const noRestrictions = (): Restrictions => ({ forbid: {}, autofail: [], spare: [] });
const STEP_KIND: Record<Exclude<Forbid, "attack-source">, "action" | "bonus" | "reaction" | "movement"> = { actions: "action", bonus: "bonus", reactions: "reaction", movement: "movement" };
/** Adds a set of modifiers' restrictions (from an effect named `name`, put on by `by`). */
export function restrictionsOf(mods: Modifier[], name: string, by: number | null, into: Restrictions = noRestrictions()): Restrictions {
  for (const m of mods) {
    if (m.kind === "forbid") {
      if (m.what === "attack-source") { if (by != null && !into.spare.includes(by)) into.spare.push(by); }
      else into.forbid[STEP_KIND[m.what]] ??= name;
    }
    if (m.kind === "autofail" && !into.autofail.includes(m.save)) into.autofail.push(m.save);
  }
  return into;
}

/** Extra damage on hits, as a creature carries it: on its own hits, and on hits it takes (from `from`, or anyone). */
export type Extra = { value: string; damage_type: string; name: string; from?: number | null };
export function extrasOf(mods: Modifier[], name: string, from: number | null = null): { dealing: Extra[]; taking: Extra[] } {
  const x = mods.filter((m) => m.kind === "extra") as Extract<Modifier, { kind: "extra" }>[];
  return {
    dealing: x.filter((m) => m.when === "dealing").map((m) => ({ value: m.value, damage_type: m.damageType, name })),
    taking: x.filter((m) => m.when === "taking").map((m) => ({ value: m.value, damage_type: m.damageType, name, from })),
  };
}

/** How a creature takes a kind of damage: half, double, or none. */
export type Resist = "resistant" | "vulnerable" | "immune";
export const RESISTS: Resist[] = ["resistant", "vulnerable", "immune"];

/** Several sources together: immune wins; resistant and vulnerable cancel out. */
export function combineResist(levels: Resist[] | undefined): Resist | null {
  if (!levels?.length) return null;
  if (levels.includes("immune")) return "immune";
  const r = levels.includes("resistant"), v = levels.includes("vulnerable");
  return r && v ? null : r ? "resistant" : v ? "vulnerable" : null;
}

/** Damage as a creature with that resistance takes it (resistant: half, rounded down). */
export const afterResist = (amount: number, r: Resist | null) => (r === "immune" ? 0 : r === "resistant" ? Math.floor(amount / 2) : r === "vulnerable" ? amount * 2 : amount);

/** Resistances from modifiers, by damage type. */
export function resistsOf(mods: Modifier[], into: Record<string, Resist[]> = {}): Record<string, Resist[]> {
  for (const m of mods) if (m.kind === "resist") (into[m.damageType] ??= []).push(m.level);
  return into;
}

/** An effect's rules: a name and the modifiers it applies (what the engine reads). */
export interface EffectDef {
  id: number;
  name: string;
  description: string;
  modifiers: Modifier[];
  builtin?: string; // a built-in effect's key: its rules are fixed
}

/** The domain's duration (E6): instant, permanent, or n of a unit (rounds, then clock units). */
export type { Duration, TimeUnit, WhenEnds } from "@tew/domain";
/** Each unit in seconds: a round is 6 (ROUND_SECONDS). */
export const UNIT_SECONDS: Record<TimeUnit, number> = { rounds: 6, seconds: 1, minutes: 60, hours: 3600, days: 86400, weeks: 604800 };

/** A duration in rounds, as an effect on someone counts it down: instant 0, permanent null, the rest rounded up. */
export const durationRounds = (d: Duration): number | null =>
  d === "instant" ? 0 : d === "permanent" ? null : Math.ceil((d.n * UNIT_SECONDS[d.unit]) / UNIT_SECONDS.rounds);

/** Whether an effect wears off by itself, so something can put it on for a while (E6: anything but permanent). */
export const wearsOff = (e: Pick<Effect, "duration">): boolean => e.duration !== "permanent";
/** An effect lasting n rounds: its duration. */
export const forRounds = (n: number): Pick<Effect, "duration"> => ({ duration: { n, unit: "rounds" } });
/** The rounds an effect lasts as it lands on someone (null for a permanent one). */
export const landingRounds = (e: Effect): number | null => durationRounds(e.duration); // null: permanent, never runs out

/**
 * Half a duration, as a save that halves it leaves it: halved in rounds, rounded down, at least 1 (one rule in a round
 * and out of one, E6-3); instant and permanent stay. In rounds because halving in its own unit isn't half: 1 minute
 * would stay 1 minute.
 */
export const halved = (d: Duration): Duration => (typeof d === "string" ? d : { n: Math.max(1, Math.floor(durationRounds(d)! / 2)), unit: "rounds" });

/** A duration in words: "instant", "permanent", "3 rounds", "1 minute". */
export const describeDuration = (d: Duration): string =>
  typeof d === "string" ? d : `${d.n} ${d.n === 1 ? d.unit.slice(0, -1) : d.unit}`;

/**
 * An effect's lifecycle once it's put on someone: the domain's (packages/domain/src/effects.ts): the saves
 * against it (saveAttr '' = none; applySave… as it lands), when the save is rolled, whether Shake off can roll it, what
 * ends it (damage, attacking, a trigger firing, concentration lost), and what happens when it's put on again. The save
 * fields are all given (deferred 1): a new effect starts from DEFAULT_LIFECYCLE, written in full when it's made.
 */
export type Lifecycle = DomainLifecycle; // every field given: nothing is filled in when it's read (deferred 1)
export const DEFAULT_LIFECYCLE: Required<Lifecycle> = {
  saveAttr: "", saveDc: 12, applySaveAttr: "", applySaveDc: 12, applySaveOutcome: "negates", saveWhen: "end", saveAction: false,
  endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false, concentration: false, reapply: "refresh", stackLimit: 0,
};

/** A catalog effect: its rules, how long it lasts (its duration) and its lifecycle. */
export interface Effect extends EffectDef, Lifecycle {
  duration: Duration;
}

/**
 * An effect with every lifecycle field given (what isn't falls back to DEFAULT_LIFECYCLE): how an effect is put on a
 * creature, kept as it was then (later catalog edits don't reach it). Filling defaults in at read is deferred
 * cleanup (productization, effects deferred 1: E6 stores every field).
 */
export const withLifecycleDefaults = (e: Effect): Effect => ({
  ...Object.fromEntries(Object.keys(DEFAULT_LIFECYCLE).map((k) => [k, e[k as keyof Lifecycle] ?? DEFAULT_LIFECYCLE[k as keyof Lifecycle]])) as unknown as Required<Lifecycle>,
  id: e.id, name: e.name, description: e.description, ...(e.builtin ? { builtin: e.builtin } : {}),
  modifiers: e.modifiers, duration: e.duration,
});

/** An effect on a creature (the domain's EffectInstance): the effect as it landed, its rounds left, and who put it there. */
export interface EffectInstance {
  id?: number;
  effect: Effect;
  roundsLeft: number | null; // null: permanent, or while within an aura or area (E6-3)
  by: number | null;
  aura?: number; // given by this creature's aura: lasts while they're within it (no rounds, no saves to end it)
  area?: number; // given by this lasting area (its id) while they stay in it: ends as they leave (no rounds, no saves to end it)
  whenEnds?: WhenEnds; // an aura's or area's: what its grant does with it as they leave (E6-5); only those have it
}

/**
 * Rounds of game time past those worked through one by one (passing time ticks the first 600 of them, an hour, with
 * their saves and damage): taken off every countdown at once (E6-3). Permanent effects and those from an aura or area
 * stay; any that run out wear off. Changes `effectsOn`; returns what wore off, as log lines.
 */
export function takeOffRounds(effectsOn: Map<number, EffectInstance[]>, rounds: number, nameOf: (id: number) => string): string[] {
  const log: string[] = [];
  if (rounds <= 0) return log;
  for (const [id, list] of effectsOn) {
    effectsOn.set(id, list.flatMap((a) => {
      if (a.roundsLeft === null || whileWithin(a)) return [a];
      const left = a.roundsLeft - rounds;
      if (left > 0) return [{ ...a, roundsLeft: left }];
      log.push(`${a.effect.name} wears off ${nameOf(id)}.`);
      return [];
    }));
  }
  return log;
}

/**
 * What's left of an aura's or area's effect as someone leaves it (E6-5): if its grant says "runs", it stays on, counting
 * down its own duration from now (a permanent one stays for good); otherwise, or an instant one, nothing (it comes off).
 */
export const afterLeaving = (a: EffectInstance): EffectInstance | null => {
  if (a.whenEnds !== "runs" || landingRounds(a.effect) === 0) return null;
  return { effect: a.effect, roundsLeft: landingRounds(a.effect), by: a.by };
};

/** What's left of an effect on someone, in words: "3 rounds", "1 round", "permanent". */
export const roundsLeftText = (a: EffectInstance): string => (a.roundsLeft === null ? "permanent" : `${a.roundsLeft} round${a.roundsLeft === 1 ? "" : "s"}`);

/** Lasts while they're within something (an aura, an area), not for rounds: no ticking down, no saves to end it. */
export const whileWithin = (a: EffectInstance) => a.aura != null || a.area != null;

/** Its rules (an older stored copy without any: none). */
export const modifiersOf = (c: Effect): Modifier[] => c.modifiers ?? [];

/**
 * A creature's effects with `c` put on again (lasting `rounds`, by `by`), by its re-application rule: refresh (its
 * rounds start over), stack (another alongside, up to its limit; past that the one with fewest rounds left starts
 * over) or ignore (no change). `applied` says whether anything changed.
 */
export function reapplied(list: EffectInstance[], c: Effect, rounds: number | null, by: number | null): { list: EffectInstance[]; applied: boolean } {
  const same = list.filter((a) => a.effect.id === c.id && !whileWithin(a)), fresh: EffectInstance = { effect: c, roundsLeft: rounds, by };
  if (!same.length) return { list: [...list, fresh], applied: true };
  if (c.reapply === "ignore") return { list, applied: false };
  if (c.reapply === "stack") {
    if (!c.stackLimit || same.length < c.stackLimit) return { list: [...list, fresh], applied: true };
    const oldest = same.reduce((a, b) => ((b.roundsLeft ?? Infinity) < (a.roundsLeft ?? Infinity) ? b : a)); // a permanent one has the most left
    return { list: list.map((a) => (a === oldest ? fresh : a)), applied: true };
  }
  return { list: [...list.filter((a) => !same.includes(a)), fresh], applied: true }; // (one from an aura stays, for as long as they're within it)
}

/**
 * Whether an effect stays on once it has landed: not an instant one (E6-3: it does what it does as it lands, then it's
 * gone), nor one with only instant parts (an instant heal and nothing else).
 */
export const lingers = (c: Effect) => c.duration !== "instant" && modifiersOf(c).some((m) => m.kind !== "instant" && m.kind !== "temphp" && m.kind !== "strain");

/** What an effect's modifiers do to rolls, as a status's boosts and roll grants. */
export function rollChanges(mods: Modifier[]): { boosts: Boost[]; grants: RollGrant[]; sets: { target: ModifierTarget; value: number; plus?: Attribute }[]; factors: { target: ModifierTarget; factor: number }[]; tweaks: RollTweak[]; caps: { target: ModifierTarget; value: number }[] } {
  return {
    boosts: mods.flatMap((m) => (m.kind === "boost" ? [{ target: m.target, value: m.value, ...(m.unit ? { unit: m.unit } : {}) }] : [])),
    grants: mods.flatMap((m) => (m.kind === "roll" ? [{ roll: m.roll, mode: m.mode }] : [])),
    sets: mods.flatMap((m) => (m.kind === "set" ? [{ target: m.target, value: m.value, ...(m.plus ? { plus: m.plus } : {}), ...(m.unit ? { unit: m.unit } : {}) }] : [])),
    factors: mods.flatMap((m) => (m.kind === "multiply" ? [{ target: m.target, factor: m.factor }] : [])),
    tweaks: mods.filter((m): m is RollTweak => m.kind === "reroll" || m.kind === "minroll" || m.kind === "crit" || m.kind === "nocrit"),
    caps: mods.flatMap((m) => (m.kind === "cap" && m.target !== "darkvision" ? [{ target: m.target, value: m.value, ...(m.unit ? { unit: m.unit } : {}) }] : [])),
  };
}

/** "1d2 poison damage a round", "disadvantage on their attack rolls", "+2 defense". */
export function describeModifier(m: Modifier): string {
  if (m.kind === "periodic") return m.heal ? `heals ${m.value} a round` : `${m.value}${m.damageType ? ` ${m.damageType}` : ""} damage a round${m.saveAttr ? ` (${m.saveAttr} DC ${m.saveDc ?? 12}: ${savePct(m)}% on a save)` : ""}`;
  if (m.kind === "instant") return m.heal ? `heals ${m.value}` : `${m.value}${m.damageType ? ` ${m.damageType}` : ""} damage at once`;
  if (m.kind === "roll") return `${m.mode} on ${rollKindLabel(m.roll).toLowerCase()}`;
  if (m.kind === "forbid") return `can't ${m.what === "actions" ? "take actions" : m.what === "bonus" ? "take bonus actions" : m.what === "reactions" ? "react" : m.what === "movement" ? "move" : "attack whoever caused it"}`;
  if (m.kind === "autofail") return `fails ${m.save} saves`;
  if (m.kind === "temphp") return `${m.value} temporary health`;
  if (m.kind === "strain") return m.points >= 0 ? `${m.points} ${m.attribute} strain` : `relieves ${-m.points} ${m.attribute} strain`;
  if (m.kind === "cap") return `${m.target === "darkvision" ? "darkvision" : targetLabel(m.target).toLowerCase()} at most ${m.value}${m.target === "darkvision" ? " ft" : ""}`;
  if (m.kind === "sense") return m.sense === "blind" ? `blind: sees only within ${m.range ?? 5} ft` : m.sense === "invisible" ? "invisible" : m.sense === "darkvision" ? `darkvision ${m.range ?? 60} ft` : "sees invisible things";
  if (m.kind === "reroll") return `rerolls ${m.at === 1 ? "a 1" : `${m.at} or less`} on ${rollKindLabel(m.roll).toLowerCase()} (keeps the new roll)`;
  if (m.kind === "minroll") return `a d20 below ${m.min} counts as ${m.min} on ${rollKindLabel(m.roll).toLowerCase()}`;
  if (m.kind === "crit") return `critical hits on ${m.range}–20`;
  if (m.kind === "nocrit") return "critical hits against them are normal hits";
  if (m.kind === "trigger") {
    const other = m.damageTo === "self" ? "them" : m.on === "hit" || m.on === "attacked" || m.on === "would_hit" ? "the attacker" : m.on === "hitting" ? "whoever they hit" : m.on === "damaged" ? "whoever hurt them" : "them";
    const what = [
      (m.damage || m.amountMod) && `${[m.damage, m.amountMod && `${m.amountMod.whose === "self" ? "their" : "the other's"} ${m.amountMod.attr} modifier`].filter(Boolean).join(" + ")}${m.heal ? " healing" : `${m.damageType ? ` ${m.damageType}` : ""} damage`} to ${other}${m.saveAttr ? ` (${m.saveAttr} DC ${m.saveDc}: ${savePct(m)}% on a save)` : ""}`,
      m.effect && `${m.given?.name ?? "an effect"} on ${m.effectOn === "self" ? "themselves" : other}`,
      m.reroll && "the attacker rerolls and uses the lower result",
    ].filter(Boolean).join(" and ");
    const own = m.on === "moves" || m.on === "start";
    return `${m.on === "would_hit" ? "when an attack would hit them" : m.on === "attacked" ? "when attacked" : m.on === "hit" ? "when hit" : m.on === "hitting" ? "when they hit" : m.on === "moves" ? "when they move" : m.on === "damaged" ? "when they take damage" : "at the start of each round"}${m.from === "source" ? " (by the source)" : ""}${!own && m.reach === "melee" ? " in melee" : ""}${m.reaction ? " (reaction)" : ""}: ${what.replace(" on themselves", " on them") || "nothing"}`;
  }
  if (m.kind === "aura") return `aura ${m.radius} ft: ${m.given?.name ?? "an effect"} on ${m.who === "friendly" ? "allies" : m.who === "enemy" ? "enemies" : "everyone"}${m.self ? " (itself too)" : ""} within it`;
  if (m.kind === "maxhp") return `${m.value >= 0 ? "+" : ""}${m.value} maximum health`;
  if (m.kind === "set") return `${targetLabel(m.target).toLowerCase()} becomes ${m.value}${m.plus ? ` + ${m.plus}` : ""}`;
  if (m.kind === "multiply") return `${targetLabel(m.target).toLowerCase()} ×${m.factor === 0.5 ? "½" : m.factor}`;
  if (m.kind === "speed") return m.factor === 0 ? "speed 0" : m.factor === 0.5 ? "half speed" : `speed ×${m.factor}`;
  if (m.kind === "extra") return m.when === "dealing" ? `+${m.value}${m.damageType ? ` ${m.damageType}` : ""} damage on their hits` : `takes +${m.value}${m.damageType ? ` ${m.damageType}` : ""} damage when hit by its source`;
  if (m.kind === "resist") return `${m.level === "immune" ? "immune to" : m.level} ${m.level === "immune" ? "" : "to "}${m.damageType}`.replace("  ", " ");
  return `${m.value} ${targetLabel(m.target).toLowerCase()}`;
}

/** An effect's modifiers in words, with a full set said once ("resistant to all damage", "disadvantage on ability checks"). */
export function describeRules(e: Pick<EffectDef, "modifiers">): string {
  let mods = e.modifiers;
  const out: string[] = [];
  for (const level of RESISTS) {
    const r = mods.filter((m) => m.kind === "resist" && m.level === level);
    if (r.length >= DAMAGE_TYPES.length) { out.push(`${level === "immune" ? "immune to" : `${level} to`} all damage`); mods = mods.filter((m) => !r.includes(m)); }
  }
  for (const mode of ["advantage", "disadvantage"] as const) {
    const c = mods.filter((m) => m.kind === "roll" && m.mode === mode && m.roll.startsWith("check:"));
    if (c.length >= ATTRIBUTES.length) { out.push(`${mode} on ability checks`); mods = mods.filter((m) => !c.includes(m)); }
  }
  return [...mods.map(describeModifier), ...out].join(", ");
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** "Fortitude DC 12 when applied negates · 6 rounds · Fortitude DC 12 ends it". */
export const describeLifecycle = (c: Lifecycle & { duration?: Duration }, withDuration = true) =>
  [
    c.applySaveAttr && `${cap(c.applySaveAttr)} DC ${c.applySaveDc ?? 12} when applied ${c.applySaveOutcome === "halves" ? "halves it" : "negates"}`,
    withDuration && c.duration && describeDuration(c.duration),
    c.saveAttr && `${cap(c.saveAttr)} DC ${c.saveDc} ${c.saveWhen === "start" ? "at the start of each round" : c.saveWhen === "damaged" ? "when hurt" : "each round"}${c.saveAction ? " (or as an action)" : ""} ends it`,
    c.endsOnDamage && "ends when hurt",
    c.endsOnAttack && "ends when they attack",
    c.endsOnTrigger && "ends once its trigger fires",
    c.concentration && "needs concentration",
    c.reapply === "stack" ? `stacks${c.stackLimit ? ` (up to ${c.stackLimit})` : ""}` : c.reapply === "ignore" ? "doesn't renew" : "",
  ].filter(Boolean).join(" · ");

/** "1d2 poison damage a round, disadvantage on their attack rolls · 6 rounds · Fortitude DC 12 ends it" ("heals 1d10" alone for an instant one). */
export const describeEffect = (c: Effect, withDuration = true) =>
  [describeRules({ modifiers: modifiersOf(c) }), lingers(c) && describeLifecycle(c, withDuration)].filter(Boolean).join(" · ");
