/**
 * Auras: an effect's aura modifier gives an effect to creatures within so many feet of whoever has it (its own,
 * from gear, or from an effect on it), following it as it moves. The effect lasts while they're within it and
 * ends as they leave. An effect with a save as it lands is rolled on entering; passing keeps them safe until they
 * leave and come back (a "pass", kept per creature and effect). The same effect from two auras counts once.
 * Walls and closed doors between them block an aura (Q8).
 */
import { modifiersOf, type EffectInstance, type Effect, type Modifier, type WhenEnds } from "./effects.ts";
import { fits, relation, type Allegiance } from "./sides.ts";
import { FEET_PER_SQUARE, crosses } from "./movement.ts";
import type { Segment } from "./visibility.ts";

export type AuraModifier = Extract<Modifier, { kind: "aura" }>;
type Pos = { col: number; row: number };

/** Auras a creature gives off now: its standing ones, and those of effects on it (not ones it only has from another's aura). */
export const aurasOf = (standing: AuraModifier[], list: EffectInstance[] = []): (AuraModifier & { given: Effect })[] =>
  [...standing, ...list.filter((a) => a.aura == null).flatMap((a) => modifiersOf(a.effect))].filter(
    (m): m is AuraModifier & { given: Effect } => m.kind === "aura" && !!m.given,
  );

/** Whether `b` is within `radius` ft of `a` (squares on a grid count like moving: diagonals are 5 ft). */
export function withinFeet(a: Pos, b: Pos, radius: number, gridless: boolean): boolean {
  const squares = gridless ? Math.hypot(a.col - b.col, a.row - b.row) : Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));
  return squares * FEET_PER_SQUARE <= radius + 1e-6;
}

/** Who should be getting which aura effect now, as "token:effect" → the effect and whose aura it is (the nearest). */
export function auraWants(o: {
  ids: number[];
  where: (id: number) => Pos | undefined;
  allegiance: (id: number) => Allegiance;
  down: Set<number>;
  standing: (id: number) => AuraModifier[];
  effectsOn: Map<number, EffectInstance[]>;
  gridless: boolean;
  walls?: Segment[]; // what blocks an aura (walls, closed doors; not windows)
}): Map<string, { target: number; source: number; effect: Effect; whenEnds: WhenEnds }> {
  const out = new Map<string, { target: number; source: number; effect: Effect; whenEnds: WhenEnds; d: number }>();
  for (const source of o.ids) {
    const from = o.where(source);
    if (!from || o.down.has(source)) continue;
    for (const aura of aurasOf(o.standing(source), o.effectsOn.get(source))) {
      for (const target of o.ids) {
        const at = o.where(target);
        if (!at || o.down.has(target)) continue;
        if (target === source ? !aura.self : !fits(aura.who, relation(o.allegiance(source), o.allegiance(target)))) continue;
        if (!withinFeet(from, at, aura.radius, o.gridless)) continue;
        if (target !== source && o.walls?.some((w) => crosses({ x: from.col + 0.5, y: from.row + 0.5 }, { x: at.col + 0.5, y: at.row + 0.5 }, w))) continue; // a wall in the way
        const key = `${target}:${aura.given.id}`, d = Math.hypot(from.col - at.col, from.row - at.row);
        if (!out.has(key) || d < out.get(key)!.d) out.set(key, { target, source, effect: aura.given, whenEnds: aura.whenEnds, d });
      }
    }
  }
  return new Map([...out].map(([k, { d: _d, ...w }]) => [k, w]));
}

/**
 * Brings aura effects in line with who's where: those no longer within an aura lose its effect (`leave`),
 * passes of those who left are forgotten, and those newly within get it (`enter`, which returns false when they
 * pass its save: they're safe until they leave).
 */
export function syncAuras(
  effectsOn: Map<number, EffectInstance[]>,
  wants: Map<string, { target: number; source: number; effect: Effect; whenEnds: WhenEnds }>,
  passes: Set<string>,
  enter: (target: number, c: Effect, source: number, whenEnds: WhenEnds) => boolean,
  leave: (target: number, a: EffectInstance) => void,
) {
  for (const [id, list] of [...effectsOn]) for (const a of [...list]) if (a.aura != null && !wants.has(`${id}:${a.effect.id}`)) leave(id, a);
  for (const key of [...passes]) if (!wants.has(key)) passes.delete(key);
  for (const [key, w] of wants) {
    if (passes.has(key) || (effectsOn.get(w.target) ?? []).some((a) => a.aura != null && a.effect.id === w.effect.id)) continue;
    if (!enter(w.target, w.effect, w.source, w.whenEnds)) passes.add(key);
  }
}

/** An aura effect as it sits on a creature: no rounds of its own (null; it never ticks down). */
export const auraEffectInstance = (c: Effect, source: number, whenEnds: WhenEnds): EffectInstance => ({ effect: c, roundsLeft: null, by: source, aura: source, whenEnds });
