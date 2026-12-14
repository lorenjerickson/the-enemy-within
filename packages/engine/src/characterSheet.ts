/**
 * A character over its creature (F3a; G0b M27, M30; G0d D17): its fields are the creature's with its own laid over
 * them; the ranks it holds are its rank and every one before it in the chain; what it can do is the actor `assemble`
 * (G5) makes from its creature, ranks and equipment, put into words with where each part came from. Pure: callers
 * hand it what they've read.
 */
import { usableOf, type ActionFields } from "./actionCard.ts";
import { assemble, sourceName } from "./assemble.ts";
import { ATTRIBUTES } from "./attributes.ts";
import type { Item } from "./catalog.ts";
import { creatureLine, type CreatureLike } from "./creatureCard.ts";
import { MOVEMENT_TYPES } from "./creatureTypes.ts";
import { effectFromFields } from "./effectGrammar.ts";
import type { Effect } from "./effects.ts";
import type { EquipSlot } from "./itemTypes.ts";
import type { ModifierTarget } from "./modifiers.ts";
import type { ActorSources, ItemSource, RankSource } from "./sources.ts";
import { convertSpeed, formatSpeed, type Speed } from "./speed.ts";

type EffectLike = { name: string } & Record<string, unknown>;
type Copy = { from: string; effect: EffectLike };
type ActionCopy = { from: string; action: ActionFields; effects: Copy[] };

/** The creature's fields the sheet reads (a creature's, or a character's over it). */
export type SheetLike = Omit<CreatureLike, "effects" | "actions"> & {
  name: string;
  attributes: Record<string, number>;
  movement: Record<string, Speed>;
  equipment: Partial<Record<string, string | null>>;
  effects: Copy[];
  actions: ActionCopy[];
};

/** The creature's fields with the character's own over them (a null or missing own value reads from the creature). */
export function overlay<T extends Record<string, unknown>>(creature: T, own: Record<string, unknown>, name: string): T {
  const mine = Object.fromEntries(Object.entries(own).filter(([k, v]) => v !== null && v !== undefined && k !== "name"));
  return { ...creature, ...mine, name };
}

/** Which of the creature's fields are the character's own. */
export const ownKeys = (own: Record<string, unknown>): string[] => Object.keys(own).filter((k) => own[k] !== null && own[k] !== undefined);

type ChainRank = { id: string; follows: string[] };
/** The ranks a character holding `held` has, first to last: it, and back along each rank's first "follows". */
export function ranksHeld<T extends ChainRank>(held: string | null, ranks: T[]): T[] {
  const out: T[] = [];
  const byId = new Map(ranks.map((r) => [r.id, r]));
  for (let r = held ? byId.get(held) : undefined; r && !out.includes(r); r = r.follows.map((f) => byId.get(f)).find(Boolean))
    out.unshift(r);
  return out;
}

/** "Detective (Law Enforcement). Cave rat: beast, 0.3 m. Health 1d4. …" */
export function characterLine(sheet: SheetLike, creatureName: string, rank: { name: string; profession: string } | null): string {
  const r = rank ? `${rank.name === rank.profession ? rank.name : `${rank.name} (${rank.profession})`}. ` : "";
  return `${r}${creatureName}: ${creatureLine(sheet)}`;
}

/** An item as the sheet needs it: its fields, with the gear F2c added. */
export type ItemLike = { id: string; fields: { name: string; type: string; description?: string; weight?: number; value?: number; rarity?: string } & Record<string, unknown> };
export type RankLike = { id: string; name: string; profession: string; modifiers: { target: string; value: string }[]; actions: ActionCopy[] };

const effectOfCopies = (copies: Copy[]) => (name: string): Effect | undefined => {
  const c = copies.find((x) => x.effect.name === name);
  return c ? effectFromFields(c.effect as never) : undefined;
};
const usable = (a: ActionCopy, reach = 5) => usableOf(a.action, effectOfCopies(a.effects), reach);
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

function engineItem(i: ItemLike, n: number): Item {
  const f = i.fields;
  return {
    id: n, name: f.name, description: f.description ?? "", image: null, type: f.type as Item["type"], weight: f.weight ?? 0, value: f.value ?? 0,
    rarity: (f.rarity ?? "common") as Item["rarity"], durability: (f.durability as number | undefined) ?? 100,
    defense: text(f.defense), damage: text(f.damage), attack: text(f.attack),
    maxStack: (f.maxStack as number | null | undefined) ?? null, capacity: (f.capacity as number | null | undefined) ?? null,
    slots: (f.slots as EquipSlot[] | undefined) ?? [], rangeFt: (f.rangeFt as number | undefined) ?? 5, hands: ((f.hands as number | undefined) ?? 0) as Item["hands"],
  };
}

/** What `assemble` needs, from the sheet, the ranks held (first to last) and the items in its slots. */
export function sourcesOf(sheet: SheetLike, ranks: RankLike[], items: ItemLike[]): ActorSources {
  const byId = new Map(items.map((i) => [i.id, i]));
  const worn: ItemSource[] = Object.entries(sheet.equipment).flatMap(([slot, id], n) => {
    const i = id ? byId.get(id) : undefined;
    if (!i) return [];
    const item = engineItem(i, n + 1);
    const effects = (i.fields.effects as Copy[] | undefined) ?? [];
    const actions = (i.fields.actions as ActionCopy[] | undefined) ?? [];
    return [{ slot: slot as EquipSlot, item, actions: actions.map((a) => usable(a, item.rangeFt)), standing: effects.map((e) => effectFromFields(e.effect as never)) }];
  });
  const rankSources: RankSource[] = ranks.map((r, n) => ({
    id: n + 1, name: r.name, profession: r.profession,
    modifiers: r.modifiers.map((m) => ({ target: m.target as ModifierTarget, value: m.value })),
    actions: r.actions.map((a) => usable(a)), standing: [],
  }));
  return {
    characterId: "", name: sheet.name,
    kind: {
      creature: { id: 0, name: sheet.name, type: sheet.type as never, attributes: sheet.attributes as never, movement: sheet.movement as never },
      actions: sheet.actions.map((a) => usable(a)),
      standing: sheet.effects.map((e) => effectFromFields(e.effect as never)),
    },
    ranks: rankSources, worn, background: null, effects: [],
    state: { health: { current: 0, maximum: 0, temporary: 0 }, strain: {}, statuses: [], allegiance: "neutral" },
    token: null,
  };
}

const ftPerSecond = (ftPerRound: number) => formatSpeed(convertSpeed({ value: ftPerRound, dist: "ft", per: "round" }, "ft", "s"));
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** What the character can do, in words, each with what gave it. `kindName`: what to call the creature it's from. */
export function abilitiesOf(sources: ActorSources, kindName: string) {
  const a = assemble(sources);
  const name = (r: Parameters<typeof sourceName>[0]) => (r.kind === "kind" ? kindName : sourceName(r));
  return {
    attributes: ATTRIBUTES.map((k) => ({ name: capital(k), value: String(a.attributes[k].value), from: a.attributes[k].from.map((x) => `${x.part} from ${name(x.source)}`) })),
    speeds: MOVEMENT_TYPES.filter((m) => a.speeds[m].value > 0)
      .map((m) => ({ name: capital(m), value: ftPerSecond(a.speeds[m].value), from: a.speeds[m].from.map((x) => `${x.part} from ${name(x.source)}`) })),
    actions: a.actions.map((x) => ({ name: x.action.name, value: "", from: [name(x.from)] })),
    effects: a.effects.map((x) => ({ name: x.name, value: "", from: [name(x.from)] })),
  };
}
