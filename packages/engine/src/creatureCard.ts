/**
 * What a creature is, in a line for its card (F2d), and the checks its fields need beyond their shape. Pure.
 */
import { isDiceFormula } from "./itemTypes.ts";
import { formatSpeed, type Speed } from "./speed.ts";

type Named = { name: string };
/** The parts of a creature's fields the line reads. */
export type CreatureLike = {
  type: string; height: number; health: string; movement: Record<string, Speed>;
  effects: { effect: Named }[]; actions: { action: Named }[];
};

const VERBS: [string, string][] = [
  ["walking", "walks"], ["running", "runs"], ["swimming", "swims"], ["climbing", "climbs"], ["crawling", "crawls"], ["jumping", "jumps"], ["flying", "flies"],
];
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** "Beast, 0.3 m. Health 1d4. Walks 5 ft/s, swims 2 ft/s. Always: Keen nose. Actions: Bite." */
export function creatureLine(f: CreatureLike): string {
  const out = [`${capital(f.type)}, ${Math.round(f.height * 100) / 100} m.`, `Health ${f.health}.`];
  const moves = VERBS.filter(([m]) => (f.movement[m]?.value ?? 0) > 0).map(([m, verb]) => `${verb} ${formatSpeed(f.movement[m]!)}`);
  out.push(moves.length ? `${capital(moves.join(", "))}.` : "Can't move.");
  if (f.effects.length) out.push(`Always: ${f.effects.map((e) => e.effect.name).join(", ")}.`);
  if (f.actions.length) out.push(`Actions: ${f.actions.map((a) => a.action.name).join(", ")}.`);
  return out.join(" ");
}

/** What's wrong with a creature's fields beyond their shape, in words (none: []). */
export function creatureProblems(f: { health: string }): string[] {
  return isDiceFormula(f.health) ? [] : [`the health "${f.health}" isn't dice (like 2d8+4)`];
}
