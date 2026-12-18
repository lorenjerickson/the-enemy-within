/**
 * The shape of the hand-curated creature text (ai/import/curated/*.ts). The source catalogues in ai/generated keep
 * the numbers (health, attributes, the featured speed) and the art; these files hold everything that was rewritten:
 * the name, type, height, description and each action's wording and mechanics. The importer joins the two by id.
 */

export type Attr = "might" | "intellect" | "wisdom" | "charisma" | "fortitude" | "sanity" | "agility";
export type Damage = "acid" | "bludgeoning" | "cold" | "fire" | "force" | "lightning" | "necrotic" | "piercing" | "poison" | "psychic" | "radiant" | "slashing" | "thunder";
export type Move = "walking" | "running" | "swimming" | "climbing" | "crawling" | "jumping" | "flying";
/** Starter effects every world has (packages/engine/src/starterEffects.ts). */
export type Condition = "Blinded" | "Deafened" | "Prone" | "Restrained" | "Grappled" | "Stunned" | "Frightened" | "Can't move" | "Hampered" | "Incapacitated" | "Unconscious" | "Poisoned" | "Exposed" | "Clumsy";
export type Unit = "round" | "turn" | "minute" | "hour";

export type Mechanics = {
  /** A save the target makes: attribute and DC. */
  save?: [Attr, number];
  /** Damage dice and type (taken on a failed save, or outright when there's no save). */
  dmg?: [string, Damage];
  /** How far away the target may be, in feet (default 5). */
  range?: number;
  /** Everyone in a circle round itself, this many feet across its radius. */
  burst?: number;
  /** A line from itself, this long. */
  line?: number;
  /** A cone from itself, this long. */
  cone?: number;
  /** A starter effect it puts on the target on a failed save. */
  fx?: Condition;
  /** An effect it puts on itself instead. */
  selfFx?: Condition;
  /** How long what it leaves lasts. */
  lasts?: [number, Unit];
  /** Only itself (a defensive or movement action). */
  self?: boolean;
  /** Planned as a bonus action or a reaction rather than the round's action. */
  kind?: "bonus" | "reaction";
};

/** One action: its rewritten name and rule text; `combat` actions carry mechanics, exploration ones are text only. */
export type Act = { name: string; text: string; combat: boolean } & Mechanics;

export type Curated = {
  /** The letter the source catalogue uses. */
  id: string;
  name: string;
  type: "humanoid" | "beast" | "aquatic" | "elemental";
  /** Metres, for the side-on token: standing height, or length for something long and low. */
  height: number;
  description: string;
  /** Speeds in ft/s besides the featured one (which comes from the source and is mapped by `featured`). */
  moves?: Partial<Record<Move, number>>;
  /** The app's movement mode for the source's featured mode, when the source uses one the app lacks (dig, drift…). */
  featured?: Move;
  actions: Act[];
};

export const combat = (name: string, text: string, m: Mechanics = {}): Act => ({ name, text, combat: true, ...m });
export const explore = (name: string, text: string): Act => ({ name, text, combat: false });
