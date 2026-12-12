/**
 * Sample sources for the actor (G5): a Human investigator, the Private eye profession's three ranks, a revolver, a
 * curse and a placeholder background. Used by the assemble tests and `pnpm engine:demo`; made in code, no database.
 */
import type { Item } from "../src/catalog.ts";
import type { Effect } from "../src/effects.ts";
import type { UsableAction } from "../src/roundPlan.ts";
import type { ActorSources, BackgroundSource, ItemSource, RankSource } from "../src/sources.ts";

const ft = (value: number) => ({ value, dist: "ft" as const, per: "round" as const });
const effect = (id: number, name: string, modifiers: unknown[]): Effect =>
  ({ id, name, description: "", modifiers, duration: "permanent" } as unknown as Effect);
const action = (id: number, name: string, more: Partial<UsableAction> = {}): UsableAction =>
  ({ id, name, seconds: 6, range: 1, attack: null, damage: null, roll: "normal", ...more });

export const HUMAN: ActorSources["kind"] = {
  creature: {
    id: 1, name: "Human", type: "humanoid",
    attributes: { might: 12, intellect: 14, wisdom: 13, charisma: 10, fortitude: 12, sanity: 11, agility: 14 },
    movement: { walking: ft(30), running: ft(60), swimming: ft(15), climbing: ft(15), crawling: ft(10), jumping: ft(10), flying: ft(0) },
  },
  actions: [action(1, "Punch", { damage: "1d2" })],
  standing: [],
};

export const BEAT_COP: RankSource = {
  id: 11, name: "Beat cop", profession: "Private eye",
  modifiers: [{ target: "skill:intimidation", value: "+1" }],
  actions: [action(11, "Cuff", { seconds: 3 })],
  standing: [],
};
export const DETECTIVE: RankSource = {
  id: 12, name: "Detective", profession: "Private eye",
  modifiers: [{ target: "skill:investigation", value: "+2" }],
  actions: [action(12, "Read the room", { self: true })],
  standing: [effect(12, "Keen eye", [{ kind: "sense", sense: "darkvision", range: 30 }])],
};
export const PRIVATE_EYE: RankSource = {
  id: 13, name: "Private eye", profession: "Private eye",
  modifiers: [{ target: "attribute:wisdom", value: "+1" }, { target: "movement:walking", value: "+5" }],
  actions: [action(13, "Tail", { kind: "bonus" })],
  standing: [],
};

export const REVOLVER: Item = {
  id: 21, name: "Revolver", description: "", image: null, type: "weapon", weight: 1, value: 40, rarity: "common", durability: 100,
  defense: null, damage: "2d6", attack: "+2", maxStack: null, capacity: null, slots: ["main hand"], rangeFt: 60, hands: 1,
};
export const WORN_REVOLVER: ItemSource = { slot: "main hand", item: REVOLVER, actions: [action(21, "Aimed shot", { attack: "+4", damage: "2d6", range: 12 })], standing: [] };

export const CURSE: Effect = effect(31, "Curse of the drowned", [
  { kind: "boost", target: "attribute:sanity", value: "-2" },
  { kind: "resist", damageType: "cold", level: "vulnerable" },
]);

export const DOCK_WORKER: BackgroundSource = { id: 41, name: "Dock worker", modifiers: [{ target: "skill:athletics", value: "+1" }] };

/** Ada Marsh, a Beat cop with nothing worn: the story's start. */
export const ada = (more: Partial<ActorSources> = {}): ActorSources => ({
  characterId: "ada", name: "Ada Marsh", kind: HUMAN, ranks: [BEAT_COP], worn: [], background: null, effects: [],
  state: { health: { current: 11, maximum: 12, temporary: 0 }, strain: {}, statuses: [], allegiance: "party" },
  token: null,
  ...more,
});
