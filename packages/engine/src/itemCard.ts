/**
 * What an item does, in a line for its card (F2c): its weapon dice or defense, the effects it grants while equipped,
 * its actions; and an item action's own card, read from the copies it carries and the item's reach. Pure.
 */
import { actionCard, type ActionFields } from "./actionCard.ts";
import { effectFromFields } from "./effectGrammar.ts";

type Named = { name: string };
/** The parts of an item's fields the line reads (all optional: an item saved before F2c has none). */
export type ItemLike = {
  type?: string; defense?: string; damage?: string; attack?: string; rangeFt?: number;
  effects?: { effect: Named }[]; actions?: { action: Named }[];
};

const reach = (ft: number) => (ft <= 5 ? "within reach" : `up to ${ft} feet away`);

/** "Deals 1d8 damage (+1 to hit) within reach. While equipped: Hot blade. Actions: Slash." ("" when it does nothing). */
export function itemLine(f: ItemLike): string {
  const out: string[] = [];
  if (f.type === "weapon" && f.damage) out.push(`Deals ${f.damage} damage${f.attack ? ` (${/^[+-]/.test(f.attack) ? f.attack : `+${f.attack}`} to hit)` : ""} ${reach(f.rangeFt ?? 5)}.`);
  if (f.type === "armor" && f.defense) out.push(`Defense ${f.defense}.`);
  if (f.effects?.length) out.push(`While equipped: ${f.effects.map((e) => e.effect.name).join(", ")}.`);
  if (f.actions?.length) out.push(`Actions: ${f.actions.map((a) => a.action.name).join(", ")}.`);
  return out.join(" ");
}

/** An item action's card: its effects are the copies it carries; with no range of its own it reaches as far as the item. */
export function itemActionCard(
  a: { action: ActionFields; effects: { effect: Parameters<typeof effectFromFields>[0] }[] },
  itemRangeFt = 5,
): string {
  const ids = new Map(a.effects.map((c, i) => [c.effect.name, i + 1]));
  const byName = new Map(a.effects.map((c, i) => [c.effect.name, effectFromFields(c.effect, i + 1, (n) => ids.get(n) ?? -1)]));
  return actionCard(a.action, (n) => byName.get(n), itemRangeFt);
}
