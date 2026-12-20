/**
 * A character's gear (F3b; G0a C5; BACKLOG 44): what's in each of its slots, and in each container its contents, as
 * stacks. Where an item can go and, if not, why ("Both hands are full", "The Backpack is full"); what fits a place;
 * putting, taking out and moving. Pure, with structural types: callers hand it the gear, the slots its creature has,
 * and the items it names.
 */
import type { EquipSlot } from "./itemTypes.ts";

export type Stack = { item: string; count: number; contents: Stack[] };
export type Gear = Partial<Record<EquipSlot, Stack | null>>;
/** What the rules need of an item. */
export type GearItem = { id: string; name: string; slots: EquipSlot[]; hands: number; maxStack: number | null; capacity: number | null; size?: "small" | "medium" | "large" | null };
/** A stack in the gear: the slot, then the index at each level of containers ([] is the slot's own stack). */
export type At = { slot: EquipSlot; path: number[] };
/** Where something goes: into a slot (`into` absent), or into the container at `into` under that slot. */
export type Target = { slot: EquipSlot; into?: number[] };

/** A container holds only containers smaller than itself (so nesting ends: a backpack, a belt in it, a pouch in that). */
const SIZES = { small: 1, medium: 2, large: 3 } as const;
const sizeOf = (i: GearItem) => SIZES[i.size ?? "medium"];
const HANDS: EquipSlot[] = ["main hand", "off hand"];

const most = (i: GearItem) => i.maxStack ?? 1;
const clone = (g: Gear): Gear => structuredClone(g);
const nameOf = (items: Map<string, GearItem>, id: string) => items.get(id)?.name ?? "an item no longer here";
const byId = (items: GearItem[]) => new Map(items.map((i) => [i.id, i]));

/** The stack at `at`, if there is one. */
export function stackAt(g: Gear, at: At): Stack | undefined {
  let s = g[at.slot] ?? undefined;
  for (const i of at.path) s = s?.contents[i];
  return s;
}

/** A creature's equipment as gear: one of each item, nothing inside. */
export function fromEquipment(equipment: Partial<Record<string, string | null>>): Gear {
  return Object.fromEntries(Object.entries(equipment).map(([slot, id]) => [slot, id ? { item: id, count: 1, contents: [] } : null])) as Gear;
}

/** What the gear wears: each slot's item (for what it can do). */
export function worn(g: Gear): Partial<Record<EquipSlot, string | null>> {
  return Object.fromEntries(Object.entries(g).map(([slot, s]) => [slot, s?.item ?? null]));
}

/** "the back", "the Backpack on the back", "the Pouch in the Backpack". */
export function placeName(g: Gear, list: GearItem[], t: Target): string {
  if (!t.into) return `the ${t.slot}`;
  const items = byId(list);
  const box = stackAt(g, { slot: t.slot, path: t.into });
  if (!box) return "a container no longer there";
  const parent = t.into.length ? stackAt(g, { slot: t.slot, path: t.into.slice(0, -1) }) : undefined;
  return `the ${nameOf(items, box.item)} ${parent ? `in the ${nameOf(items, parent.item)}` : `on the ${t.slot}`}`;
}

/** Whether `t` is the stack at `from`, or inside it. */
export const sameOrInside = (from: At, t: Target) =>
  t.into !== undefined && from.slot === t.slot && from.path.length <= t.into.length && from.path.every((p, i) => t.into![i] === p);

/** A target's container path read after the stack at `from` has gone (an earlier sibling's going moves later ones up). */
export function shifted(from: At, slot: EquipSlot, into: number[]): number[] {
  if (from.slot !== slot || !from.path.length) return into;
  const depth = from.path.length - 1;
  const sameParent = into.length > depth && from.path.slice(0, depth).every((p, i) => into[i] === p);
  if (!sameParent || into[depth]! <= from.path[depth]!) return into;
  return into.map((p, i) => (i === depth ? p - 1 : p));
}

/** How many of `item` fit in `box`: onto its stacks of it with room, then in new stacks while there's room for them. */
function room(box: Stack, item: GearItem, count: number, capacity: number): number {
  if (item.capacity) return box.contents.length < capacity ? count : 0;
  const topUp = box.contents.filter((s) => s.item === item.id).reduce((n, s) => n + Math.max(0, most(item) - s.count), 0);
  return Math.min(count, topUp + (capacity - box.contents.length) * most(item));
}

/**
 * Why `count` of `itemId` can't go to `t`, or null if it can. `from`: where it's moving from (it leaves there first),
 * absent for something new from the catalogue. `slots`: the slots the creature has.
 */
export function whyNot(g: Gear, slots: EquipSlot[], list: GearItem[], itemId: string, count: number, t: Target, from?: At): string | null {
  const items = byId(list);
  const item = items.get(itemId);
  if (!item) return "That item isn't in this campaign.";
  if (!slots.includes(t.slot)) return `It has no ${t.slot}.`;
  if (from && sameOrInside(from, t)) return `The ${item.name} can't go inside itself.`;
  const after = from ? take(g, from).gear : g;
  if (!t.into) {
    const there = after[t.slot];
    if (!item.slots.includes(t.slot)) return `The ${item.name} doesn't go on the ${t.slot}.`;
    if (there) return `The ${t.slot} has the ${nameOf(items, there.item)}.`;
    if (count > most(item)) return `A stack of ${item.name} holds at most ${most(item)}.`;
    if (HANDS.includes(t.slot)) {
      const other = after[HANDS.find((h) => h !== t.slot)!];
      const otherItem = other ? items.get(other.item) : undefined;
      if (item.hands === 2 && other) return "Both hands are full.";
      if (otherItem?.hands === 2) return `The ${otherItem.name} takes both hands.`;
    }
    return null;
  }
  const into = from ? shifted(from, t.slot, t.into) : t.into;
  const box = stackAt(after, { slot: t.slot, path: into });
  if (!box) return "That container isn't there.";
  const boxItem = items.get(box.item);
  if (!boxItem?.capacity) return `The ${nameOf(items, box.item)} isn't a container.`;
  if (item.capacity && sizeOf(item) >= sizeOf(boxItem)) return `Only smaller containers go in the ${boxItem.name}.`;
  if (room(box, item, count, boxItem.capacity) < count) return `The ${boxItem.name} is full.`;
  return null;
}

/** The gear without the stack at `at`, and that stack. */
export function take(g: Gear, at: At): { gear: Gear; taken: Stack | null } {
  const next = clone(g);
  if (!at.path.length) {
    const taken = next[at.slot] ?? null;
    next[at.slot] = null;
    return { gear: next, taken };
  }
  const parent = stackAt(next, { slot: at.slot, path: at.path.slice(0, -1) });
  const [taken] = parent ? parent.contents.splice(at.path[at.path.length - 1]!, 1) : [];
  return { gear: next, taken: taken ?? null };
}

/** `stack` put at `t` (call `whyNot` first): in a slot, or into a container, onto its stacks of the item with room first. */
export function put(g: Gear, list: GearItem[], stack: Stack, t: Target): Gear {
  const next = clone(g);
  if (!t.into) { next[t.slot] = structuredClone(stack); return next; }
  const box = stackAt(next, { slot: t.slot, path: t.into })!;
  const item = byId(list).get(stack.item);
  if (!item || item.capacity) { box.contents.push(structuredClone(stack)); return next; }
  let left = stack.count;
  for (const s of box.contents) {
    if (s.item !== stack.item || left <= 0) continue;
    const add = Math.min(left, most(item) - s.count);
    if (add > 0) { s.count += add; left -= add; }
  }
  while (left > 0) { const n = Math.min(left, most(item)); box.contents.push({ item: stack.item, count: n, contents: [] }); left -= n; }
  return next;
}

/** The stack at `from` moved to `t` (call `whyNot` with `from` first). */
export function move(g: Gear, list: GearItem[], from: At, t: Target): Gear {
  const { gear, taken } = take(g, from);
  if (!taken) return g;
  return put(gear, list, taken, t.into ? { slot: t.slot, into: shifted(from, t.slot, t.into) } : t);
}

/** Every place in the gear something could go: each slot the creature has, and each container in it, with names. */
export function targets(g: Gear, slots: EquipSlot[], list: GearItem[]): { target: Target; name: string }[] {
  const items = byId(list);
  const out: { target: Target; name: string }[] = [];
  const walk = (slot: EquipSlot, s: Stack, path: number[]) => {
    if (items.get(s.item)?.capacity) out.push({ target: { slot, into: path }, name: placeName(g, list, { slot, into: path }) });
    s.contents.forEach((c, i) => walk(slot, c, [...path, i]));
  };
  for (const slot of slots) {
    out.push({ target: { slot }, name: `the ${slot}` });
    const s = g[slot];
    if (s) walk(slot, s, []);
  }
  return out;
}

/** Every stack in the gear, where it is, first to last. */
export function stacks(g: Gear): { at: At; stack: Stack; depth: number }[] {
  const out: { at: At; stack: Stack; depth: number }[] = [];
  const walk = (slot: EquipSlot, s: Stack, path: number[]) => {
    out.push({ at: { slot, path }, stack: s, depth: path.length });
    s.contents.forEach((c, i) => walk(slot, c, [...path, i]));
  };
  for (const [slot, s] of Object.entries(g)) if (s) walk(slot as EquipSlot, s, []);
  return out;
}

/** Why an item can't go somewhere, or null: `whyNot`'s shape, so a host can give the system's rule instead (SYS2b). */
export type WhyNot = (g: Gear, slots: EquipSlot[], list: GearItem[], itemId: string, count: number, t: Target, from?: At) => string | null;

/**
 * The possession side of gear, for a system's equipment rules (SYS2b): where a stack is, the gear without one, whether a
 * place is inside a stack, and a path once a stack has left. Nothing here says what may go where.
 */
export const possession = {
  stackAt: (g: Gear, slot: EquipSlot, path: number[]) => stackAt(g, { slot, path }) ?? null,
  without: (g: Gear, from: At) => take(g, from).gear,
  inside: (from: At, t: Target) => sameOrInside(from, t),
  shifted: (from: At, slot: EquipSlot, into: number[]) => shifted(from, slot, into),
};

/** What's wrong with a whole gear, as the API refuses it: everything checked as if put in, in order. */
const tooBig = (item: GearItem, count: number) => (count > most(item) ? `A stack of ${item.name} holds at most ${most(item)}.` : null);
/** The rules gearProblems checks with: today's, or a system's (SYS2b). */
export type GearRules = { whyNot: WhyNot; tooBig: (item: GearItem, count: number) => string | null };

export function gearProblems(g: Gear, slots: EquipSlot[], list: GearItem[], rules: GearRules = { whyNot, tooBig }): string[] {
  const problems: string[] = [];
  let built: Gear = {};
  const add = (s: Stack, t: Target) => {
    const item = list.find((i) => i.id === s.item);
    const no = (item && rules.tooBig(item, s.count)) || rules.whyNot(built, slots, list, s.item, s.count, t);
    if (no) return void problems.push(no);
    built = put(built, list, { ...s, contents: [] }, t);
    const here = t.into ? [...t.into, stackAt(built, { slot: t.slot, path: t.into })!.contents.length - 1] : [];
    for (const c of s.contents) add(c, { slot: t.slot, into: here });
  };
  for (const [slot, s] of Object.entries(g)) if (s) add(s, { slot: slot as EquipSlot });
  return [...new Set(problems)];
}
