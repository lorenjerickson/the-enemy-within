/**
 * What a rank gives, in a line for its card (F2e), the checks its modifiers need beyond their shape, and the rules of
 * a profession's chain of ranks: no loops, and removing a rank keeps the chain (its next ranks follow the ranks it
 * followed, or start the profession). Pure.
 */
import { isModifierFormula } from "./itemTypes.ts";
import { isModifierTarget, targetLabel } from "./modifiers.ts";

type Named = { name: string };
export type RankModifierLike = { target: string; value: string };
/** The parts of a rank the line reads; `items` are its starting items' names. */
export type RankLike = { modifiers: RankModifierLike[]; items: string[]; actions: { action: Named }[] };
/** A rank in a chain: its id and the ranks it follows. */
export type ChainLink = { id: string; follows: string[] };

/** "+1 Intellect" for an attribute, skill or speed; "+1d4 damage" for the rest. */
export function modifierLabel(m: RankModifierLike): string {
  if (!isModifierTarget(m.target)) return `${m.value} ${m.target}`;
  const label = targetLabel(m.target);
  const plain = label.replace(/ \((attribute|skill|movement)\)$/, "");
  return `${m.value} ${plain === label ? label[0]!.toLowerCase() + label.slice(1) : plain}`;
}

/** "+1 Intellect, 1d4 damage. Starts with: Badge. Actions: Arrest." or "Gives nothing yet." */
export function rankLine(f: RankLike): string {
  const out: string[] = [];
  if (f.modifiers.length) out.push(`${f.modifiers.map(modifierLabel).join(", ")}.`);
  if (f.items.length) out.push(`Starts with: ${f.items.join(", ")}.`);
  if (f.actions.length) out.push(`Actions: ${f.actions.map((a) => a.action.name).join(", ")}.`);
  return out.length ? out.join(" ") : "Gives nothing yet.";
}

/** What's wrong with a rank's modifiers beyond their shape, in words (none: []). */
export function rankProblems(f: { modifiers: RankModifierLike[] }): string[] {
  return f.modifiers.flatMap((m) => [
    ...(isModifierTarget(m.target) ? [] : [`there's nothing called "${m.target}" for a modifier to change`]),
    ...(isModifierFormula(m.value) ? [] : [`the modifier "${m.value}" isn't a number or dice (like +1 or 1d4)`]),
  ]);
}

/** Whether `id` following `follows` would make a loop: it follows itself, or a rank that (eventually) follows it. */
export function wouldLoop(id: string, follows: string[], chain: ChainLink[]): boolean {
  const followsOf = new Map(chain.map((r) => [r.id, r.follows]));
  const seen = new Set<string>();
  const queue = [...follows];
  while (queue.length) {
    const next = queue.shift()!;
    if (next === id) return true;
    if (seen.has(next)) continue;
    seen.add(next);
    queue.push(...(followsOf.get(next) ?? []));
  }
  return false;
}

/** The ranks whose follows change when `removed` goes, and their new follows: `removed`'s own, in its place. */
export function afterRemoving(removed: string, chain: ChainLink[]): ChainLink[] {
  const gone = chain.find((r) => r.id === removed);
  const instead = gone?.follows ?? [];
  return chain
    .filter((r) => r.id !== removed && r.follows.includes(removed))
    .map((r) => ({ id: r.id, follows: [...new Set(r.follows.flatMap((f) => (f === removed ? instead : [f])))] }));
}

/** The chain's ranks in order: starting ranks first, then each rank after every rank it follows (ties keep the given order). */
export function chainOrder<T extends ChainLink>(chain: T[]): T[] {
  const ids = new Set(chain.map((r) => r.id));
  const out: T[] = [];
  const placed = new Set<string>();
  let left = [...chain];
  while (left.length) {
    const ready = left.filter((r) => r.follows.every((f) => placed.has(f) || !ids.has(f)));
    const step = ready.length ? ready : [left[0]!]; // a loop (refused on write) can't stall the order
    for (const r of step) { out.push(r); placed.add(r.id); }
    left = left.filter((r) => !placed.has(r.id));
  }
  return out;
}

/** "Ranks: Beat Cop, Detective, Inspector." or "No ranks yet." */
export function professionLine(rankNames: string[]): string {
  return rankNames.length ? `Ranks: ${rankNames.join(", ")}.` : "No ranks yet.";
}
