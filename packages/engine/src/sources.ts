/**
 * What an actor is assembled from (G5; G0b M30, M31). Each source is its own type with one job, handed to `assemble`
 * by its caller: the engine never reads a database. Changes go to the sources, never to the actor (M31): damage, an
 * effect landing, an item equipped, a rank gained change one of these, and the next assembly shows it.
 * Adding a source later is one new type here and one line in `assemble`.
 */
import type { Attribute } from "./attributes.ts";
import type { Creature, Item } from "./catalog.ts";
import type { EquipSlot } from "./itemTypes.ts";
import type { EffectInstance, Effect } from "./effects.ts";
import type { ModifierTarget } from "./modifiers.ts";
import type { Allegiance } from "./sides.ts";
import type { Status } from "./status.ts";
import type { UsableAction } from "./roundPlan.ts";

/** Where something on an actor came from, for its sheet ("+2 to Investigation, from Detective"). */
export type SourceRef =
  | { kind: "kind"; id: number; name: string } // its creature
  | { kind: "rank"; id: number; name: string; profession: string }
  | { kind: "item"; id: number; name: string; slot: EquipSlot }
  | { kind: "effect"; id: number; name: string }
  | { kind: "background"; id: number; name: string }
  | { kind: "everyone"; name: string }; // what every actor has (Improvise)

/** A flat or dice modifier a source gives (a rank's "+2 Investigation", a background's skill). */
export type SourceModifier = { target: ModifierTarget; value: string };

/** Its kind: the creature it's an instance of, as the character overrides it (M27): attributes, speeds, natural attacks. */
export interface KindSource {
  creature: Pick<Creature, "id" | "name" | "type" | "attributes" | "movement">;
  actions: UsableAction[]; // a bite, a claw
  standing: Effect[]; // what its kind always has (a wolf's keen smell, a ghost's darkvision)
}

/** One rank held. Ranks are cumulative (scenario 19): a Private Eye keeps what Beat Cop and Detective gave. */
export interface RankSource {
  id: number;
  name: string;
  profession: string;
  modifiers: SourceModifier[];
  actions: UsableAction[];
  standing: Effect[];
}

/** An item worn or held, in its slot, with what it lets its wearer do and what it always gives while worn. */
export interface ItemSource {
  slot: EquipSlot;
  item: Item;
  actions: UsableAction[];
  standing: Effect[];
}

/** Its background (28): upbringing, trade, standing. A placeholder shape until Loren designs backgrounds. */
export interface BackgroundSource {
  id: number;
  name: string;
  modifiers: SourceModifier[];
}

/** How the character is doing: held by the character (M33), never by the actor. */
export interface CharacterState {
  health: { current: number; maximum: number; temporary: number };
  strain: Partial<Record<Attribute, number>>; // drained by rests (C6)
  statuses: Status[]; // what actions left on it this round or for a while
  allegiance: Allegiance; // today's three sides, until F6's relationships (26)
}

/** Everything an actor is assembled from. */
export interface ActorSources {
  characterId: string;
  name: string;
  kind: KindSource;
  ranks: RankSource[]; // in the order gained
  worn: ItemSource[];
  background: BackgroundSource | null;
  effects: EffectInstance[]; // on the character: lasting ones (a curse, M33) and those from play
  state: CharacterState;
  token: { id: number } | null; // presence (27): at most one token; a character in the Tavern or off the map has none
}

/** A value on the sheet and the sources behind it, in the order they applied. */
export type Sourced<T> = { value: T; from: { source: SourceRef; part: string }[] };
