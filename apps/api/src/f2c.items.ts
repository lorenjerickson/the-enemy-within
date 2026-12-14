import { NO_GEAR, type EffectFields, type ItemAction, type ItemFields, type ItemGear } from "@wanderlust/contracts";
import { retune } from "@wanderlust/engine/effectCopy";
import { itemLine } from "@wanderlust/engine/itemCard";
import { isDiceFormula, isModifierFormula } from "@wanderlust/engine/itemTypes";
import { invalid, type AuthoringScope } from "@wanderlust/services";
import type { Repos } from "./deps.ts";
import { ruleProblem } from "./f2a.routes.ts";
import { actionProblems } from "./f2b.routes.ts";

/**
 * F2c: the rest of an item, and its copies of effects and actions, checked on the way in. Fields that don't fit the
 * item's type are dropped (Loren's approved decision 4). A copy of a library effect may differ from what it was copied
 * from only in what a copy may change (its name, duration, save DCs and its rules' numbers): anything else is taken
 * from the copy it had, or from the library's when newly added.
 */

const GEAR_KEYS = Object.keys(NO_GEAR) as (keyof ItemGear)[];

/** An item's gear as stored, with the defaults for what it doesn't say (items saved before F2c). */
export function gearOf(f: Record<string, unknown>): ItemGear {
  return Object.fromEntries(GEAR_KEYS.map((k) => [k, f[k] ?? NO_GEAR[k]])) as ItemGear;
}

export const cardOf = (f: Record<string, unknown>): string => itemLine({ ...gearOf(f), type: f.type as string | undefined });

/** What doesn't fit the item's type, back to nothing. */
function fitted(type: string | undefined, g: ItemGear): ItemGear {
  return {
    ...g,
    ...(type === "armor" ? {} : { defense: "" }),
    ...(type === "weapon" ? {} : { damage: "", attack: "", rangeFt: 5 }),
    ...(type === "container" ? {} : { capacity: null, size: null }),
    ...(g.stackable ? {} : { maxStack: null }),
  };
}

export const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

type Copy = { from: string; effect: EffectFields };
type Copies<E extends Copy> = { effects: E[]; actions: ItemAction[] };

/**
 * An item's or a creature's copies as they may be kept, given the ones it had (`was`, none when new): each effect copy
 * tuned onto the copy it had with the same name it came from, or onto the scope's library effect; problems in words.
 * The library is the scope's, so a campaign's copies come from the campaign's effects.
 */
export async function settleCopies<E extends Copy>(repos: Repos, s: AuthoringScope, posted: Copies<E>, was: Copies<E> | null, owner: "item" | "creature" | "rank" | "character") {
  const problems: string[] = [];
  const library = new Map((await repos.authoring.list(s, "effect")).map((e) => [String(e.fields.name), e.fields as unknown as EffectFields]));
  const settle = (effect: EffectFields, from: string, had: Copy | undefined, where: string): EffectFields => {
    const base = had && had.from === from ? had.effect : library.get(from);
    if (!base) { problems.push(`${where}: there's no effect called "${from}" here`); return effect; }
    try { return { ...base, ...retune({ ...base }, effect) }; } catch (e) { problems.push(`${where}: ${(e as Error).message}`); return effect; }
  };
  const names = new Set(library.keys());
  const rulesOk = (e: EffectFields, where: string) => e.rules.forEach((r, i) => { const p = ruleProblem(r, new Set([...names, e.name])); if (p) problems.push(`${where}, rule ${i + 1}: ${p}`); });

  const effects = posted.effects.map((ie, i) => {
    const where = `the effect "${ie.effect.name}"`;
    const effect = settle(ie.effect, ie.from, was?.effects[i], where);
    rulesOk(effect, where);
    return { ...ie, effect };
  });
  const actions = posted.actions.map((ia, i) => {
    const copies = ia.effects.map((c, j) => {
      const where = `the action "${ia.action.name}"'s effect "${c.effect.name}"`;
      const effect = settle(c.effect, c.from, was?.actions[i]?.effects[j], where);
      rulesOk(effect, where);
      return { ...c, effect };
    });
    for (const p of actionProblems(ia.action, new Set(copies.map((c) => c.effect.name)))) problems.push(`the action "${ia.action.name}": ${p.replace("here", `on this ${owner}`)}`);
    return { ...ia, effects: copies };
  });
  return { effects, actions, problems };
}

/**
 * The gear to keep for an item whose fields will be `merged`, given the gear it had (`was`, none when new). Throws
 * `invalid` listing each problem in words.
 */
export async function settleGear(repos: Repos, s: AuthoringScope, merged: Record<string, unknown>, was: ItemGear | null): Promise<ItemGear> {
  const g = fitted(merged.type as string | undefined, gearOf(merged));
  const problems: string[] = [];
  if (g.defense && !isDiceFormula(g.defense)) problems.push(`the defense "${g.defense}" isn't dice (like 1d4)`);
  if (g.damage && !isDiceFormula(g.damage)) problems.push(`the damage "${g.damage}" isn't dice (like 1d8 or 2d6+3)`);
  if (g.attack && !isModifierFormula(g.attack)) problems.push(`the to-hit "${g.attack}" isn't a number or dice (like +1 or 1d4)`);

  const copies = await settleCopies(repos, s, g, was, "item");
  problems.push(...copies.problems);
  if (problems.length) throw invalid(problems.map((p) => `${capital(p)}.`).join(" "));
  return { ...g, effects: copies.effects, actions: copies.actions };
}

/** For a change: the gear keys to write (only those that differ from what the item has), or none if gear isn't touched. */
export async function gearChanges(repos: Repos, s: AuthoringScope, current: Record<string, unknown>, changes: Partial<ItemFields>): Promise<Partial<ItemGear>> {
  const touched = "type" in changes || GEAR_KEYS.some((k) => k in changes);
  if (!touched) return {};
  const was = gearOf(current);
  const now = await settleGear(repos, s, { ...current, ...changes }, was);
  return Object.fromEntries(GEAR_KEYS.filter((k) => k in changes || JSON.stringify(now[k]) !== JSON.stringify(was[k])).map((k) => [k, now[k]]));
}
