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
