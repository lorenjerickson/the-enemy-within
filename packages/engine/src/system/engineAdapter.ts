/**
 * Dry run: the platform side for the interpreter, built on today's engine types. A creature is what `rulesOf` takes
 * (attributes, gear, statuses) plus its own modifiers (resistances, triggers) and health; `modifiers` is the one
 * accessor the bundle's formulas read through.
 */
import type { Item } from "../catalog.ts";
import { whileWithin, type EffectInstance, type Modifier } from "../effects.ts";
import type { Status } from "../status.ts";
import type { Platform } from "./interpreter.ts";

export type BundleCreature = {
  name: string;
  attributes: Record<string, number>;
  statuses: Status[];
  mods?: Modifier[];
  items: Item[]; // worn or held
  weapon?: Item;
  health: { max: number; current: number; temporary: number };
  effects?: EffectInstance[]; // the effect instances on it
  hurtThisTick?: number[]; // effects whose damage hurt it this tick (folded from EffectDamaged)
  healthAtTick?: number; // its health as the tick began
  concentratingOn?: unknown[];
};

/** Who is on the map, for creatures(). */
export const world: { creatures: BundleCreature[] } = { creatures: [] };

/** What each recorded event changes (the folds the system's kinds declare). */
export function fold(e: { type: string; [k: string]: any }) {
  const c = (e.subject ?? e.target) as BundleCreature | undefined;
  switch (e.type) {
    case "HealthChanged": c!.health = { ...c!.health, current: e.current, temporary: e.temporary }; break;
    case "EffectEnded": if (e.instance) c!.effects = (c!.effects ?? []).filter((a) => a !== e.instance); break;
    case "EffectCountedDown": c!.effects = (c!.effects ?? []).map((a) => (a === e.instance ? { ...a, roundsLeft: e.left } : a)); break;
    case "EffectDamaged": if (e.amount > 0) c!.hurtThisTick = [...(c!.hurtThisTick ?? []), e.effect.id]; break;
    case "TimeReached": if (e.mark === "roundEnd") for (const k of world.creatures) { k.hurtThisTick = []; k.healthAtTick = k.health.current; } break; // a fresh tick
  }
}

export const enginePlatform: Platform = {
  modifiers: (c, kind) => {
    const k = c as BundleCreature;
    switch (kind) {
      case "roll": return k.statuses.flatMap((s) => s.grants);
      case "boost": return k.statuses.flatMap((s) => s.boosts);
      case "set": return k.statuses.flatMap((s) => s.sets ?? []);
      case "cap": return k.statuses.flatMap((s) => s.caps ?? []);
      case "multiply": return k.statuses.flatMap((s) => s.factors ?? []);
      case "crit": case "nocrit": case "reroll": case "minroll": return k.statuses.flatMap((s) => (s.tweaks ?? []).filter((t) => t.kind === kind));
      default: return (k.mods ?? []).filter((m) => m.kind === kind);
    }
  },
  worn: (c) => (c as BundleCreature).items,
  sees: () => true, // no map in these tests: everyone sees everyone
  isMelee: () => true,
  adjacent: () => false,
  creatures: () => world.creatures,
  effectsOn: (c: unknown) => (c as BundleCreature).effects ?? [],
  modifiersOf: (effect: { modifiers?: Modifier[] }, kind: string) => (effect.modifiers ?? []).filter((m) => m.kind === kind),
  whileWithin: (a: EffectInstance) => whileWithin(a),
  alive: (c: unknown) => (c as BundleCreature).health.current > 0,
  unspent: () => true,
  keptUpBy: () => [], // what a caster keeps up, on everyone (none in these tests: only whether it breaks is checked)
};
