import { z } from "zod";
import { Spot } from "./f4b.ts";
import { Deadline } from "./f5b.ts";

/**
 * F5c's contracts: what a discovery gives when it's revealed (DR5, DR6, DR16, Q4–Q9; docs/spec/f5-tasks.md F5c), each
 * grant to the recipients it declares. Giving them is F5e's. Grants travel with their discovery. Zod only.
 */

const Id = z.uuid();

/** Who receives a grant (DR16): the one who revealed it, everyone who learns it, or the whole party. */
export const RECIPIENTS = ["revealer", "learners", "party"] as const;
export const Recipient = z.enum(RECIPIENTS);
export type Recipient = z.infer<typeof Recipient>;
export const RECIPIENT_LABELS: Record<Recipient, string> = { revealer: "The one who revealed it", learners: "Everyone who learns it", party: "The whole party" };

export const VERACITIES = ["truth", "belief", "rumor", "falsehood"] as const;
/** GM-only (Q4): players never see it. */
export const Veracity = z.enum(VERACITIES);
export type Veracity = z.infer<typeof Veracity>;

/** The same targets as a rank's modifiers (f2e.ts): an attribute, a skill, health, attack and so on. */
const ModifierTarget = z.string().regex(/^(health|attack|damage|defense|save|check|(attribute|save):(might|intellect|wisdom|charisma|fortitude|sanity|agility)|skill:.+|movement:(walking|running|swimming|climbing|crawling|jumping|flying))$/);

/** What an assertion is about: a thing a discovery can be attached to (its kind as in f5a's ATTACHABLE). */
export const Subject = z.object({ kind: z.string().min(1).max(40), id: Id });

export const Grant = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("item"), item: Id, quantity: z.number().int().min(1).max(999), to: Recipient }),
  /** Permanent (`lasts` null) or for an amount of game time (Q8). */
  z.object({ kind: z.literal("modifier"), target: ModifierTarget, value: z.string().trim().min(1).max(20), lasts: Deadline.nullable(), to: Recipient }),
  /** A location, a level, or part of a level (a rectangle in feet) known (Q9). */
  z.object({ kind: z.literal("knowledge"), place: z.object({ kind: z.enum(["location", "level"]), id: Id }), area: z.object({ a: Spot, b: Spot }).nullable(), to: Recipient }),
  /** A statement about a subject (none: the world at large), `[[Name]]` linking to things here (Q6); its holder or source players see (Q5). */
  z.object({ kind: z.literal("assertion"), subject: Subject.nullable(), statement: z.string().trim().min(1).max(5_000), holder: z.string().max(120), veracity: Veracity, to: Recipient }),
  /** An objective it assigns (completing one is set on the objective, F5b). */
  z.object({ kind: z.literal("objective"), objective: Id, to: Recipient }),
]);
export type Grant = z.infer<typeof Grant>;
export type GrantKind = Grant["kind"];
export const GRANT_LABELS: Record<GrantKind, string> = { item: "An item", modifier: "A modifier", knowledge: "Knowledge of a place", assertion: "An assertion", objective: "An objective" };
/** Who receives each kind unless the GM changes it (Q7). */
export const DEFAULT_RECIPIENT: Record<GrantKind, Recipient> = { item: "revealer", modifier: "learners", knowledge: "learners", assertion: "learners", objective: "party" };

/** `[[Name]]` in a statement. */
export const MENTION = /\[\[([^\]]+)\]\]/g;

/**
 * F5d: the ways a discovery is revealed (DR7, DR10–DR12, Q11–Q14; f5-tasks.md F5d). Table play needs none: the GM
 * can always reveal by hand. A map trigger reveals through its "Reveal a discovery" step (f4c.ts).
 */
export const PATH_KINDS = ["npc", "objective", "proximity", "encounter", "interact", "possession", "equipping"] as const;
export type PathKind = (typeof PATH_KINDS)[number];
export const PATH_LABELS: Record<PathKind, string> = {
  npc: "Talking to someone", objective: "An objective", proximity: "Coming near", encounter: "Meeting a creature or character",
  interact: "Interacting with something", possession: "Getting hold of an item", equipping: "Equipping an item",
};
/** What's rolled and the totals that reveal it (`to` null: and up). None: it's revealed automatically. */
export const Check = z.object({ roll: ModifierTarget, from: z.number().int().min(-99).max(999), to: z.number().int().min(-99).max(999).nullable(),
  /** F6c1 (Loren): a blind check: its player still rolls, but only the GM sees the dice and the total. */
  blind: z.boolean().default(false) })
  .refine((c) => c.to === null || c.to >= c.from, { message: "A range's end can't be below its start." });
export type Check = z.infer<typeof Check>;
const check = { check: Check.nullable() };
export const Path = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("npc"), character: Id, ...check }),
  z.object({ kind: z.literal("objective"), objective: Id, when: z.enum(["assigned", "completed"]), ...check }),
  z.object({ kind: z.literal("proximity"), feet: z.number().int().min(0).max(5_000), ...check }),
  z.object({ kind: z.literal("encounter"), who: z.object({ kind: z.enum(["creature", "character"]), id: Id }), ...check }),
  z.object({ kind: z.literal("interact"), thing: Subject, ...check }),
  z.object({ kind: z.literal("possession"), item: Id, ...check }),
  z.object({ kind: z.literal("equipping"), item: Id, ...check }),
]);
export type Path = z.infer<typeof Path>;

/** A thing's checks (F5d decision 5): one per roll, its bands in order, each the discovery it reveals. */
export const Band = z.object({ from: z.number(), to: z.number().nullable(), discovery: z.object({ id: Id, name: z.string() }), path: z.enum(PATH_KINDS) });
export const ThingCheck = z.object({ roll: z.string(), bands: z.array(Band) });
export type ThingCheck = z.infer<typeof ThingCheck>;

// ── F5e: reveals in a run (f5-tasks.md F5e, decisions 1–3) ──

/** How a discovery was revealed: by the GM's hand at the table, or one of its paths. */
export const REVEAL_HOWS = ["table", ...PATH_KINDS] as const;
export const RevealHow = z.enum(REVEAL_HOWS);
export type RevealHow = z.infer<typeof RevealHow>;
export const REVEAL_HOW_LABELS: Record<RevealHow, string> = { table: "By you, at the table", ...PATH_LABELS };

/** The GM reveals a discovery to characters in the run, one of them (or none) revealing it. */
export const RevealDiscovery = z.object({ to: z.array(Id).min(1).max(50), revealer: Id.nullable(), how: RevealHow });
export type RevealDiscovery = z.infer<typeof RevealDiscovery>;
export const RetractReveal = z.object({ from: z.array(Id).min(1).max(50) });

const Named = z.object({ id: Id, name: z.string() });
/** One reveal as the GM reads it: to whom (those it was taken back from marked), and what each grant gave whom. */
export const Reveal = z.object({
  id: Id, discovery: Named, how: RevealHow, revealer: Named.nullable(),
  to: z.array(Named.extend({ retracted: z.boolean() })),
  given: z.array(z.object({ grant: Grant, to: z.array(Named) })),
  /** What its grants point at, by id (as a discovery's `names`). */
  names: z.record(z.string(), z.string()),
});
export type Reveal = z.infer<typeof Reveal>;

export const OBJECTIVE_STATES = ["open", "assigned", "succeeded", "failed"] as const;
/** An objective's state in a run, and whom it was assigned to (null: the whole party). */
export const ObjectiveState = z.object({ state: z.enum(OBJECTIVE_STATES), to: z.array(Named).nullable() });
export type ObjectiveState = z.infer<typeof ObjectiveState>;
export const AssignObjective = z.object({ to: z.array(Id).max(50).nullable() });
export const SettleObjective = z.object({ outcome: z.enum(["succeeded", "failed"]) });

// ── F5e2: checks rolled in a run ──

/** The GM rolls a check for one of the run's characters (all the GM's until players' characters join runs, F7). */
export const RollCheck = z.object({ at: Id, roll: ModifierTarget, character: Id });
/** F6c1: an ad hoc roll the GM asks of a character on the spot: a check (skill:x, attribute:x) or a save (save:x, with its DC), blind or not. */
export const RollMode = z.enum(["normal", "advantage", "disadvantage"]);
export const AskRoll = z.object({ character: Id, roll: z.string().regex(/^(skill|attribute|save):[a-z_]+$/), dc: z.number().int().min(0).max(99).nullable().default(null), blind: z.boolean().default(false), purpose: z.string().max(200).default(""),
  /** F6c2 (Loren): the GM's advantage or disadvantage; null: the system's, from what grants it. */
  mode: RollMode.nullable().default(null) });
/** F6c1: a roll request as its player sees it (the old prompt): blind ones never carry their dice or total. */
export const MyRoll = z.object({ id: z.string(), name: z.string(), roll: z.string(), purpose: z.string(), formula: z.string(), mode: RollMode, blind: z.boolean(), rolled: z.boolean(),
  /** F6c2: where each part of the formula comes from (the old breakdown). */
  parts: z.array(z.object({ formula: z.string(), source: z.string() })),
  /** `kept`: which of the faces counts (the other is dropped: struck through). */
  result: z.object({ faces: z.array(z.number()), kept: z.number().int(), modifier: z.number(), total: z.number(), outcome: z.string() }).nullable() });
export const MyRolls = z.object({ open: MyRoll.nullable(), more: z.number().int().min(0) });
export type MyRolls = z.infer<typeof MyRolls>;
/** F6c1: the rolls asked, as the GM sees them: who, what, waiting or rolled; dice only for a blind roll (item 58). */
export const AskedRoll = z.object({ id: z.string(), character: z.string(), name: z.string(), roll: z.string(), blind: z.boolean(), mode: RollMode, status: z.enum(["waiting", "rolled", "closed"]),
  total: z.number().nullable(), faces: z.array(z.number()).nullable() });
export type AskedRoll = z.infer<typeof AskedRoll>;
/** A check at a thing, as the GM sees it on a discovery's page: its bands, and each character's roll if they've made one. */
export const RunCheck = z.object({
  at: z.object({ id: Id, name: z.string() }), roll: z.string(), path: z.enum(PATH_KINDS), bands: z.array(Band), blind: z.boolean().default(false),
  /** F6c1: the characters whose roll of it is asked and not yet rolled. */
  waiting: z.array(z.object({ character: Id, name: z.string() })).default([]),
  rolled: z.array(z.object({ character: Id, name: z.string(), d20: z.number(), modifier: z.number(), total: z.number(), revealed: z.object({ id: Id, name: z.string() }).nullable() })),
});
export type RunCheck = z.infer<typeof RunCheck>;
