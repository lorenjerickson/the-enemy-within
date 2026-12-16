import { z } from "zod";
import { Origin, Revision } from "./base.ts";

/**
 * F5b's contracts: objectives (G3; docs/spec/f5-tasks.md, F5b), made in a world, a campaign or a run: what the party
 * or some characters are asked to do, its deadline, what completes it (DR15) and its reward and penalty. Assigning,
 * checking and settling one in a run are F5e's; its scripts run with F6. Zod only.
 */

const Id = z.uuid();

export const DEADLINE_UNITS = ["hours", "days", "weeks"] as const;
export const DeadlineUnit = z.enum(DEADLINE_UNITS);
export type DeadlineUnit = z.infer<typeof DeadlineUnit>;
/** Game time from when it's assigned (decision 3). */
export const Deadline = z.object({ amount: z.number().int().min(1).max(10_000), unit: DeadlineUnit });
export type Deadline = z.infer<typeof Deadline>;

/** The players' words, a discovery revealed and a script, each optional. */
export const Outcome = z.object({ text: z.string().max(5_000), discovery: Id.nullable(), script: Id.nullable() });
export type Outcome = z.infer<typeof Outcome>;

export const ObjectiveFields = z.object({
  name: z.string().trim().min(1).max(120),
  /** What it asks, as players read it. */
  text: z.string().max(20_000),
  /** The GM's notes; never sent to a player. */
  gmText: z.string().max(20_000),
  /** The whole party, or the characters named (decision 2). */
  party: z.boolean(),
  characters: z.array(Id).max(50),
  deadline: Deadline.nullable(),
  /** Discoveries that complete it when revealed (DR15), and whether any one does or it takes all. */
  completedBy: z.array(Id).max(50),
  completes: z.enum(["any", "all"]),
  /** A script of the world's that says when it's done (recorded for F6). */
  condition: Id.nullable(),
  reward: Outcome,
  penalty: Outcome,
});
export type ObjectiveFields = z.infer<typeof ObjectiveFields>;

/** An objective as the API answers it; `names` names what it links to (characters, discoveries, scripts). */
export const Objective = z.object({
  id: Id, fields: ObjectiveFields, revision: Revision, origin: Origin,
  names: z.record(z.string(), z.string()),
});
export type Objective = z.infer<typeof Objective>;

export const NO_OUTCOME: Outcome = { text: "", discovery: null, script: null };
export const OBJECTIVE_DEFAULTS = {
  text: "", gmText: "", party: true, characters: [], deadline: null, completedBy: [], completes: "any", condition: null,
  reward: NO_OUTCOME, penalty: NO_OUTCOME,
} as const;
export const CreateObjective = z.object({ fields: ObjectiveFields.partial().required({ name: true }) });
export type CreateObjective = z.infer<typeof CreateObjective>;
export const ChangeObjective = z.object({ fields: ObjectiveFields.partial() });
export type ChangeObjective = z.infer<typeof ChangeObjective>;
