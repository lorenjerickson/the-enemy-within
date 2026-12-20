import { z } from "zod";

// SYS2: the game system the API runs, as the screens need it: its name, its attributes in order, and its skills by the
// attribute (or attributes) they use. The editors take their lists from here instead of from the engine.
export const SystemSummary = z.object({
  id: z.string(),
  name: z.string(),
  attributes: z.array(z.string()),
  skillsByAttribute: z.record(z.string(), z.array(z.string())),
  /** SYS2b: the bundle itself (data), so a screen can run the system's rules where it must answer at once (gear). */
  bundle: z.record(z.string(), z.unknown()),
});
export type SystemSummary = z.infer<typeof SystemSummary>;
