import { z } from "zod";
import { Origin, Revision } from "./base.ts";

/**
 * F2f's contracts: the scripts library (the frozen app's), in a world or one campaign. A script has a name (what
 * `run('…')` calls it by; unique case aside across the world), what it's for, and its source. Zod only.
 */

const Id = z.uuid();

export const ScriptFields = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(400),
  source: z.string().max(100_000),
});
export type ScriptFields = z.infer<typeof ScriptFields>;

/** A script as the API answers it; `card` says what it runs; `runs` are the names it runs, `missing` those not in the library. */
export const Script = z.object({
  id: Id, fields: ScriptFields, revision: Revision, origin: Origin, card: z.string(),
  runs: z.array(z.string()), missing: z.array(z.string()),
});
export type Script = z.infer<typeof Script>;

export const CreateScript = z.object({ fields: ScriptFields });
export type CreateScript = z.infer<typeof CreateScript>;
export const ChangeScript = z.object({ fields: ScriptFields.partial() });
export type ChangeScript = z.infer<typeof ChangeScript>;
